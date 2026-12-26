import { error, json } from "@/lib/http";
import { homeReport, projectReport } from "@/lib/queries";
import { requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const projectId = new URL(request.url).searchParams.get("projectId");
  if (projectId) {
    const report = await projectReport(viewer, projectId);
    if (!report) return error("Project not found", 404);
    return json({ report });
  }
  return json({ report: await homeReport(viewer) });
}
