import { cleanEmail, error, isEmail, json, readJson } from "@/lib/http";
import { projectAccess, taskAccess } from "@/lib/permissions";
import { deleteTaskGrant, isGrantRole, listTaskGrants, upsertTaskGrant } from "@/lib/queries";
import { requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const access = await taskAccess(viewer, id);
  if (!access?.canSee) return error("Task not found", 404);
  const project = await projectAccess(viewer, access.projectId);
  if (!project?.canShare) return error("Only the owner can see task sharing", 403);
  return json({ grants: await listTaskGrants(id) });
}

export async function POST(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const access = await taskAccess(viewer, id);
  if (!access?.canSee) return error("Task not found", 404);
  const project = await projectAccess(viewer, access.projectId);
  if (!project?.canShare) return error("Only the owner can share this task", 403);
  const body = await readJson<{ email?: string; role?: string }>(request);
  if (body instanceof Response) return body;
  const email = cleanEmail(body.email);
  if (!isEmail(email)) return error("Enter a valid email", 400);
  if (!isGrantRole(body.role)) return error("Role must be view or edit", 400);
  await upsertTaskGrant(id, email, body.role);
  return json({ grants: await listTaskGrants(id) });
}

export async function DELETE(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const access = await taskAccess(viewer, id);
  if (!access?.canSee) return error("Task not found", 404);
  const project = await projectAccess(viewer, access.projectId);
  if (!project?.canShare) return error("Only the owner can revoke access", 403);
  const body = await readJson<{ grantId?: string }>(request);
  if (body instanceof Response) return body;
  if (!body.grantId) return error("Grant is required", 400);
  await deleteTaskGrant(id, body.grantId);
  return json({ grants: await listTaskGrants(id) });
}
