import { error, json, readJson } from "@/lib/http";
import { applyPreview } from "@/lib/nl";
import type { NlPreview } from "@/lib/types";
import { requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = await readJson<{ preview?: NlPreview }>(request);
  if (body instanceof Response) return body;
  if (!body.preview?.action?.type) return error("Preview is required", 400);
  const result = await applyPreview(viewer, body.preview);
  if ("error" in result) return error(result.error, 403);
  return json({ ok: true });
}
