import { cleanText, error, json, readJson } from "@/lib/http";
import { projectAccess, taskAccess } from "@/lib/permissions";
import { deleteTask, getTask, isColumnSlug, isPriority, updateTask } from "@/lib/queries";
import { requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const task = await getTask(viewer, id);
  if (!task) return error("Task not found", 404);
  return json({ task });
}

export async function PATCH(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const access = await taskAccess(viewer, id);
  if (!access?.canEdit) return error("You cannot edit this task", 403);
  const body = await readJson<{
    title?: string;
    description?: string;
    columnSlug?: string;
    assigneeSub?: string | null;
    deadline?: string | null;
    priority?: string | null;
  }>(request);
  if (body instanceof Response) return body;
  const task = await updateTask(viewer, id, {
    title: body.title === undefined ? undefined : cleanText(body.title, 160),
    description: body.description === undefined ? undefined : cleanText(body.description, 2000),
    columnSlug: body.columnSlug === undefined ? undefined : isColumnSlug(body.columnSlug) ? body.columnSlug : undefined,
    assigneeSub: body.assigneeSub,
    deadline: body.deadline,
    priority: body.priority === undefined ? undefined : isPriority(body.priority) ? body.priority : null,
  });
  if (!task) return error("Task not found", 404);
  return json({ task });
}

export async function DELETE(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const access = await taskAccess(viewer, id);
  if (!access?.canSee) return error("Task not found", 404);
  const project = await projectAccess(viewer, access.projectId);
  if (!project?.canEditProject) return error("You cannot delete this task", 403);
  await deleteTask(id);
  return json({ ok: true });
}
