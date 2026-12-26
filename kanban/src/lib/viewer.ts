import { requireIdentity, type VerifiedIdentity } from "../../cursor/identity";
import { sql } from "./db";
import { error, refuseCrossSite } from "./http";

export type Viewer = {
  sub: string;
  email: string;
  name: string;
  kind: VerifiedIdentity["kind"];
};

export async function requireViewer(request: Request): Promise<Viewer | Response> {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  const viewer: Viewer = {
    sub: identity.sub,
    email: identity.email.trim().toLowerCase(),
    name: identity.name.trim() || identity.email.trim() || "Viewer",
    kind: identity.kind,
  };
  await bootstrapViewer(viewer);
  return viewer;
}

export async function bootstrapViewer(viewer: Viewer): Promise<void> {
  await sql(
    `insert into people (sub, email, name, updated_at)
     values ($1, $2, $3, now())
     on conflict (sub) do update set email = excluded.email, name = excluded.name, updated_at = now()`,
    [viewer.sub, viewer.email, viewer.name],
  );
  if (!viewer.email) return;
  await sql(
    `update project_grants
     set viewer_sub = $1
     where lower(email) = $2 and (viewer_sub is null or viewer_sub = $1)`,
    [viewer.sub, viewer.email],
  );
  await sql(
    `update task_grants
     set viewer_sub = $1
     where lower(email) = $2 and (viewer_sub is null or viewer_sub = $1)`,
    [viewer.sub, viewer.email],
  );
}

export function asViewer(value: Viewer | Response): Viewer {
  if (value instanceof Response) {
    throw new Error("Expected a viewer");
  }
  return value;
}

export function unauthorized(): Response {
  return error("Sign in to open this board", 401);
}
