import { json } from "@/lib/http";
import { deadlineBuckets, isPriority } from "@/lib/queries";
import { requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const url = new URL(request.url);
  const priority = url.searchParams.get("priority");
  return json(await deadlineBuckets(viewer, isPriority(priority) ? priority : null));
}
