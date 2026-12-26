import { cleanText, error, json, readJson } from "@/lib/http";
import { createProject, listProjects } from "@/lib/queries";
import { requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  return json({ projects: await listProjects(viewer) });
}

export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const body = await readJson<{ name?: string }>(request);
  if (body instanceof Response) return body;
  const name = cleanText(body.name, 80);
  if (!name) return error("Project name is required", 400);
  return json({ project: await createProject(viewer, name) }, 201);
}
