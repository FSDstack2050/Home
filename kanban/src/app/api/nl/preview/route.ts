import { cleanText, error, json, readJson } from "@/lib/http";
import { previewCommand } from "@/lib/nl";
import { requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = await readJson<{ command?: string; projectId?: string }>(request);
  if (body instanceof Response) return body;
  const command = cleanText(body.command, 500);
  if (!command) return error("Enter a command", 400);
  return json({ preview: await previewCommand(viewer, command, body.projectId) });
}
