import { parseLooseDate, todayIso } from "./dates";
import { findTasks, isColumnSlug, isPriority, listProjects, listVisibleTasks } from "./queries";
import type { ColumnSlug, NlAction, NlPreview, Priority, Task } from "./types";
import type { Viewer } from "./viewer";

const MODEL = "grok-4.7";

export async function previewCommand(viewer: Viewer, command: string, projectId?: string): Promise<NlPreview> {
  const trimmed = command.trim().slice(0, 500);
  const key = process.env.XAI_API_KEY?.trim() ?? "";
  if (key) {
    try {
      const modeled = await previewWithModel(viewer, trimmed, key, projectId);
      if (modeled) return modeled;
    } catch {
      // Fall through to the local parser when the model call fails.
    }
  }
  return previewLocally(viewer, trimmed, projectId);
}

export async function applyPreview(viewer: Viewer, preview: NlPreview): Promise<{ ok: true } | { error: string }> {
  const { createTask, updateTask, projectAccess, taskAccess } = await import("./queries").then(async (queries) => ({
    createTask: queries.createTask,
    updateTask: queries.updateTask,
    projectAccess: (await import("./permissions")).projectAccess,
    taskAccess: (await import("./permissions")).taskAccess,
  }));
  const action = preview.action;
  if (action.type === "find" || action.type === "filter") return { ok: true };
  if (action.type === "add") {
    const access = await projectAccess(viewer, action.projectId);
    if (!access?.canEditProject) return { error: "You cannot add a task to that project" };
    await createTask(viewer, action.projectId, {
      title: action.title,
      description: action.description,
      deadline: action.deadline,
      priority: action.priority,
      columnSlug: action.columnSlug,
    });
    return { ok: true };
  }
  if (action.type === "move") {
    const access = await taskAccess(viewer, action.taskId);
    if (!access?.canEdit) return { error: "You cannot move that task" };
    await updateTask(viewer, action.taskId, { columnSlug: action.columnSlug });
    return { ok: true };
  }
  const access = await taskAccess(viewer, action.taskId);
  if (!access?.canEdit) return { error: "You cannot change that task" };
  await updateTask(viewer, action.taskId, {
    title: action.title,
    deadline: action.deadline,
    priority: action.priority,
  });
  return { ok: true };
}

async function previewWithModel(
  viewer: Viewer,
  command: string,
  key: string,
  projectId?: string,
): Promise<NlPreview | null> {
  const projects = await listProjects(viewer);
  const tasks = await listVisibleTasks(viewer);
  const response = await fetch("https://api.x.ai/v1/responses", {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      input: [
        {
          role: "system",
          content:
            "Turn a kanban command into JSON only. Schema: {\"type\":\"add\"|\"find\"|\"filter\"|\"move\"|\"update\",\"summary\":string,\"projectName\"?:string,\"title\"?:string,\"query\"?:string,\"taskTitle\"?:string,\"columnSlug\"?:\"todo\"|\"doing\"|\"done\",\"deadline\"?:string|null,\"priority\"?:\"do\"|\"schedule\"|\"delegate\"|\"later\"|null,\"overdue\"?:boolean}. Dates are YYYY-MM-DD. Today is " +
            todayIso() +
            ".",
        },
        {
          role: "user",
          content: JSON.stringify({
            command,
            currentProjectId: projectId ?? null,
            projects: projects.map((project) => ({ id: project.id, name: project.name, role: project.role })),
            tasks: tasks.map((task) => ({
              id: task.id,
              title: task.title,
              projectId: task.projectId,
              projectName: task.projectName,
              column: task.columnSlug,
              deadline: task.deadline,
              priority: task.priority,
            })),
          }),
        },
      ],
    }),
  });
  if (!response.ok) return null;
  const payload = (await response.json()) as { output_text?: string; output?: Array<{ content?: Array<{ text?: string }> }> };
  const text =
    payload.output_text ??
    payload.output?.flatMap((item) => item.content ?? []).map((part) => part.text ?? "").join("") ??
    "";
  const parsed = extractJson(text);
  if (!parsed) return null;
  return resolveParsed(viewer, parsed, command, true, projectId);
}

async function previewLocally(viewer: Viewer, command: string, projectId?: string): Promise<NlPreview> {
  const lower = command.toLowerCase();
  const projects = await listProjects(viewer);
  const namedProject =
    projects.find((project) => lower.includes(project.name.toLowerCase())) ??
    projects.find((project) => project.id === projectId) ??
    projects[0];

  if (/^(show|find|search|list)\b/.test(lower) || lower.includes("overdue")) {
    const overdue = lower.includes("overdue");
    const query = command
      .replace(/^(show|find|search|list)\s+/i, "")
      .replace(/\boverdue\b/gi, "")
      .replace(/\bwork\b/gi, "")
      .replace(/\bin\b.+$/i, "")
      .trim();
    const matches = (await findTasks(viewer, query, namedProject && lower.includes(" in ") ? namedProject.id : projectId)).filter(
      (task) => (overdue ? task.overdue : true),
    );
    return {
      summary: overdue
        ? `Show overdue work${namedProject ? ` in ${namedProject.name}` : ""}`
        : `Find tasks matching “${query || command}”`,
      action: {
        type: overdue ? "filter" : "find",
        query,
        projectId: namedProject && lower.includes(" in ") ? namedProject.id : projectId,
        projectName: namedProject && lower.includes(" in ") ? namedProject.name : undefined,
        overdue,
      },
      matches,
      usedModel: false,
    };
  }

  const move = lower.match(/^move\s+(.+?)\s+to\s+(to do|todo|doing|done)\b/);
  if (move) {
    const task = await matchTask(viewer, move[1], projectId);
    const columnSlug = normalizeColumn(move[2]);
    if (!task || !columnSlug) {
      return emptyFind(command);
    }
    return {
      summary: `Move “${task.title}” to ${columnLabel(columnSlug)}`,
      action: {
        type: "move",
        taskId: task.id,
        taskTitle: task.title,
        projectId: task.projectId,
        projectName: task.projectName,
        columnSlug,
      },
      usedModel: false,
    };
  }

  if (/^(add|create)\b/.test(lower) || !/^(show|find|search|list|move)\b/.test(lower)) {
    if (!namedProject) {
      return {
        summary: "Create a project first, then add a task.",
        action: { type: "find", query: command },
        matches: [],
        usedModel: false,
      };
    }
    const priority = extractPriority(lower);
    const deadline = extractDeadline(lower);
    const title = command
      .replace(/^(add|create)\s+/i, "")
      .replace(/\b(do|schedule|delegate|later)\b/gi, "")
      .replace(/\b(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi, "")
      .replace(/,+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return {
      summary: `Add “${title || command}” to ${namedProject.name}${deadline ? ` due ${deadline}` : ""}${
        priority ? `, ${priority}` : ""
      }`,
      action: {
        type: "add",
        projectId: namedProject.id,
        projectName: namedProject.name,
        title: title || command,
        deadline,
        priority,
        columnSlug: "todo",
      },
      usedModel: false,
    };
  }

  return emptyFind(command);
}

async function resolveParsed(
  viewer: Viewer,
  parsed: Record<string, unknown>,
  command: string,
  usedModel: boolean,
  projectId?: string,
): Promise<NlPreview | null> {
  const type = String(parsed.type ?? "");
  const projects = await listProjects(viewer);
  const project =
    projects.find((item) => item.name.toLowerCase() === String(parsed.projectName ?? "").toLowerCase()) ??
    projects.find((item) => item.id === projectId) ??
    projects[0];
  if (type === "add") {
    if (!project) return null;
    const title = String(parsed.title ?? "").trim();
    if (!title) return null;
    const action: NlAction = {
      type: "add",
      projectId: project.id,
      projectName: project.name,
      title,
      deadline: typeof parsed.deadline === "string" ? parsed.deadline : null,
      priority: isPriority(parsed.priority) ? parsed.priority : null,
      columnSlug: isColumnSlug(parsed.columnSlug) ? parsed.columnSlug : "todo",
    };
    return { summary: String(parsed.summary ?? `Add “${title}” to ${project.name}`), action, usedModel };
  }
  if (type === "find" || type === "filter") {
    const query = String(parsed.query ?? parsed.title ?? command);
    const matches = (await findTasks(viewer, type === "filter" ? "" : query, project?.id)).filter((task) =>
      parsed.overdue ? task.overdue : true,
    );
    return {
      summary: String(parsed.summary ?? command),
      action: {
        type,
        query,
        projectId: project?.id,
        projectName: project?.name,
        overdue: Boolean(parsed.overdue),
        priority: isPriority(parsed.priority) ? parsed.priority : null,
      },
      matches,
      usedModel,
    };
  }
  if (type === "move" || type === "update") {
    const task = await matchTask(viewer, String(parsed.taskTitle ?? parsed.title ?? ""), project?.id);
    if (!task) return null;
    if (type === "move") {
      const columnSlug = isColumnSlug(parsed.columnSlug) ? parsed.columnSlug : normalizeColumn(String(parsed.columnSlug ?? ""));
      if (!columnSlug) return null;
      return {
        summary: String(parsed.summary ?? `Move “${task.title}”`),
        action: {
          type: "move",
          taskId: task.id,
          taskTitle: task.title,
          projectId: task.projectId,
          projectName: task.projectName,
          columnSlug,
        },
        usedModel,
      };
    }
    return {
      summary: String(parsed.summary ?? `Update “${task.title}”`),
      action: {
        type: "update",
        taskId: task.id,
        taskTitle: task.title,
        projectId: task.projectId,
        projectName: task.projectName,
        deadline: parsed.deadline === undefined ? undefined : (parsed.deadline as string | null),
        priority: parsed.priority === undefined ? undefined : isPriority(parsed.priority) ? parsed.priority : null,
        title: typeof parsed.title === "string" ? parsed.title : undefined,
      },
      usedModel,
    };
  }
  return null;
}

async function matchTask(viewer: Viewer, title: string, projectId?: string): Promise<Task | null> {
  const matches = await findTasks(viewer, title, projectId);
  return matches[0] ?? null;
}

function extractPriority(text: string): Priority | null {
  if (/\bdo\b/.test(text) && !/\btodo\b/.test(text) && !/\bto do\b/.test(text)) return "do";
  if (/\bschedule\b/.test(text)) return "schedule";
  if (/\bdelegate\b/.test(text)) return "delegate";
  if (/\blater\b/.test(text)) return "later";
  return null;
}

function extractDeadline(text: string): string | null {
  const iso = text.match(/\b\d{4}-\d{2}-\d{2}\b/);
  if (iso) return iso[0];
  for (const token of ["today", "tomorrow", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]) {
    if (text.includes(token)) return parseLooseDate(token);
  }
  return null;
}

function normalizeColumn(value: string): ColumnSlug | null {
  const text = value.trim().toLowerCase();
  if (text === "to do" || text === "todo") return "todo";
  if (text === "doing") return "doing";
  if (text === "done") return "done";
  return null;
}

function columnLabel(slug: ColumnSlug): string {
  if (slug === "todo") return "To do";
  if (slug === "doing") return "Doing";
  return "Done";
}

function extractJson(text: string): Record<string, unknown> | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function emptyFind(command: string): NlPreview {
  return {
    summary: `No change saved. Try add, find, or move. You asked: ${command}`,
    action: { type: "find", query: command },
    matches: [],
    usedModel: false,
  };
}
