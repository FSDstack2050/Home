import { cleanText, error, json, readJson } from "@/lib/http";
import { projectAccess } from "@/lib/permissions";
import { createMilestone, listMilestones } from "@/lib/queries";
import { requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const access = await projectAccess(viewer, id);
  if (!access?.canSeeProject) return error("Project not found", 404);
  return json({ milestones: await listMilestones(id) });
}

export async function POST(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const access = await projectAccess(viewer, id);
  if (!access?.canEditProject) return error("You cannot add milestones", 403);
  const body = await readJson<{ name?: string; targetDate?: string; note?: string; taskIds?: string[] }>(request);
  if (body instanceof Response) return body;
  const name = cleanText(body.name, 120);
  if (!name) return error("Milestone name is required", 400);
  if (!body.targetDate || !/^\d{4}-\d{2}-\d{2}$/.test(body.targetDate)) return error("Target date is required", 400);
  await createMilestone(id, {
    name,
    targetDate: body.targetDate,
    note: cleanText(body.note, 500),
    taskIds: Array.isArray(body.taskIds) ? body.taskIds.slice(0, 50) : [],
  });
  return json({ milestones: await listMilestones(id) }, 201);
}
