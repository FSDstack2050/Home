import { cleanText, error, json, readJson } from "@/lib/http";
import { projectAccess } from "@/lib/permissions";
import { createTask, isColumnSlug, isPriority } from "@/lib/queries";
import { requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const access = await projectAccess(viewer, id);
  if (!access?.canEditProject) return error("You cannot add tasks to this project", 403);
  const body = await readJson<{
    title?: string;
    description?: string;
    columnSlug?: string;
    assigneeSub?: string | null;
    deadline?: string | null;
    priority?: string | null;
  }>(request);
  if (body instanceof Response) return body;
  const title = cleanText(body.title, 160);
  if (!title) return error("Task title is required", 400);
  const task = await createTask(viewer, id, {
    title,
    description: cleanText(body.description, 2000),
    columnSlug: isColumnSlug(body.columnSlug) ? body.columnSlug : "todo",
    assigneeSub: body.assigneeSub || null,
    deadline: body.deadline || null,
    priority: isPriority(body.priority) ? body.priority : null,
  });
  if (!task) return error("Could not create the task", 400);
  return json({ task }, 201);
}
