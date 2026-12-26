import { json } from "@/lib/http";
import { listSharedTasks } from "@/lib/queries";
import { requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  return json({ tasks: await listSharedTasks(viewer) });
}
