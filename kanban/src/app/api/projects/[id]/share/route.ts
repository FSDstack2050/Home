import { cleanEmail, error, isEmail, json, readJson } from "@/lib/http";
import { projectAccess } from "@/lib/permissions";
import { deleteProjectGrant, isGrantRole, listProjectGrants, upsertProjectGrant } from "@/lib/queries";
import { requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const access = await projectAccess(viewer, id);
  if (!access?.canShare) return error("Only the owner can see project sharing", 403);
  return json({ grants: await listProjectGrants(id) });
}

export async function POST(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const access = await projectAccess(viewer, id);
  if (!access?.canShare) return error("Only the owner can share this project", 403);
  const body = await readJson<{ email?: string; role?: string }>(request);
  if (body instanceof Response) return body;
  const email = cleanEmail(body.email);
  if (!isEmail(email)) return error("Enter a valid email", 400);
  if (email === viewer.email) return error("You already own this project", 400);
  if (!isGrantRole(body.role)) return error("Role must be view or edit", 400);
  await upsertProjectGrant(id, email, body.role);
  return json({ grants: await listProjectGrants(id) });
}

export async function DELETE(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const access = await projectAccess(viewer, id);
  if (!access?.canShare) return error("Only the owner can revoke access", 403);
  const body = await readJson<{ grantId?: string }>(request);
  if (body instanceof Response) return body;
  if (!body.grantId) return error("Grant is required", 400);
  await deleteProjectGrant(id, body.grantId);
  return json({ grants: await listProjectGrants(id) });
}
