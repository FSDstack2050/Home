import { cleanText, error, json, readJson } from "@/lib/http";
import { sql } from "@/lib/db";
import { projectAccess } from "@/lib/permissions";
import { deleteMilestone, listMilestones, updateMilestone } from "@/lib/queries";
import { requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function projectIdFor(milestoneId: string): Promise<string | null> {
  const rows = await sql<{ project_id: string }>("select project_id from milestones where id = $1", [milestoneId]);
  return rows[0]?.project_id ?? null;
}

export async function PATCH(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const projectId = await projectIdFor(id);
  if (!projectId) return error("Milestone not found", 404);
  const access = await projectAccess(viewer, projectId);
  if (!access?.canEditProject) return error("You cannot edit this milestone", 403);
  const body = await readJson<{
    name?: string;
    targetDate?: string;
    note?: string;
    markedDone?: boolean;
    taskIds?: string[];
  }>(request);
  if (body instanceof Response) return body;
  await updateMilestone(id, projectId, {
    name: body.name === undefined ? undefined : cleanText(body.name, 120),
    targetDate: body.targetDate,
    note: body.note === undefined ? undefined : cleanText(body.note, 500),
    markedDone: body.markedDone,
    taskIds: Array.isArray(body.taskIds) ? body.taskIds.slice(0, 50) : undefined,
  });
  return json({ milestones: await listMilestones(projectId) });
}

export async function DELETE(request: Request, context: Ctx) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await context.params;
  const projectId = await projectIdFor(id);
  if (!projectId) return error("Milestone not found", 404);
  const access = await projectAccess(viewer, projectId);
  if (!access?.canEditProject) return error("You cannot delete this milestone", 403);
  await deleteMilestone(id, projectId);
  return json({ milestones: await listMilestones(projectId) });
}
