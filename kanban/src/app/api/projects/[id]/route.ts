import { cleanText, error, json, readJson } from "@/lib/http";
import { projectAccess } from "@/lib/permissions";
import { deleteProject, getProjectBoard, renameProject } from "@/lib/queries";
import { requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const board = await getProjectBoard(viewer, id);
  if (!board) return error("Project not found", 404);
  return json(board);
}

export async function PATCH(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const access = await projectAccess(viewer, id);
  if (!access?.canShare) return error("Only the owner can rename this project", 403);
  const body = await readJson<{ name?: string }>(request);
  if (body instanceof Response) return body;
  const name = cleanText(body.name, 80);
  if (!name) return error("Project name is required", 400);
  await renameProject(id, name);
  return json({ ok: true });
}

export async function DELETE(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const access = await projectAccess(viewer, id);
  if (!access?.canShare) return error("Only the owner can delete this project", 403);
  await deleteProject(id);
  return json({ ok: true });
}
