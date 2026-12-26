import { sql } from "./db";
import type { AccessRole, GrantRole } from "./types";
import type { Viewer } from "./viewer";

export type ProjectAccess = {
  projectId: string;
  ownerSub: string;
  role: AccessRole;
  canSeeProject: boolean;
  canEditProject: boolean;
  canShare: boolean;
};

export type TaskAccess = {
  taskId: string;
  projectId: string;
  canSee: boolean;
  canEdit: boolean;
  projectRole: AccessRole | null;
  taskRole: GrantRole | null;
};

function grantMatches(viewer: Viewer, viewerSub: string | null, email: string): boolean {
  if (viewerSub && viewerSub === viewer.sub) return true;
  return Boolean(viewer.email && email.toLowerCase() === viewer.email);
}

export async function projectAccess(viewer: Viewer, projectId: string): Promise<ProjectAccess | null> {
  const projects = await sql<{ id: string; owner_sub: string }>(
    "select id, owner_sub from projects where id = $1",
    [projectId],
  );
  const project = projects[0];
  if (!project) return null;
  if (project.owner_sub === viewer.sub) {
    return {
      projectId,
      ownerSub: project.owner_sub,
      role: "owner",
      canSeeProject: true,
      canEditProject: true,
      canShare: true,
    };
  }
  const grants = await sql<{ role: GrantRole; viewer_sub: string | null; email: string }>(
    "select role, viewer_sub, email from project_grants where project_id = $1",
    [projectId],
  );
  const grant = grants.find((row) => grantMatches(viewer, row.viewer_sub, row.email));
  if (!grant) {
    return {
      projectId,
      ownerSub: project.owner_sub,
      role: "view",
      canSeeProject: false,
      canEditProject: false,
      canShare: false,
    };
  }
  return {
    projectId,
    ownerSub: project.owner_sub,
    role: grant.role,
    canSeeProject: true,
    canEditProject: grant.role === "edit",
    canShare: false,
  };
}

export async function taskAccess(viewer: Viewer, taskId: string): Promise<TaskAccess | null> {
  const tasks = await sql<{ id: string; project_id: string }>(
    "select id, project_id from tasks where id = $1",
    [taskId],
  );
  const task = tasks[0];
  if (!task) return null;
  const project = await projectAccess(viewer, task.project_id);
  if (project?.canSeeProject) {
    return {
      taskId,
      projectId: task.project_id,
      canSee: true,
      canEdit: project.canEditProject,
      projectRole: project.role,
      taskRole: null,
    };
  }
  const grants = await sql<{ role: GrantRole; viewer_sub: string | null; email: string }>(
    "select role, viewer_sub, email from task_grants where task_id = $1",
    [taskId],
  );
  const grant = grants.find((row) => grantMatches(viewer, row.viewer_sub, row.email));
  if (!grant) {
    return {
      taskId,
      projectId: task.project_id,
      canSee: false,
      canEdit: false,
      projectRole: project?.canSeeProject ? project.role : null,
      taskRole: null,
    };
  }
  return {
    taskId,
    projectId: task.project_id,
    canSee: true,
    canEdit: grant.role === "edit",
    projectRole: null,
    taskRole: grant.role,
  };
}

export async function visibleProjectIds(viewer: Viewer): Promise<string[]> {
  const owned = await sql<{ id: string }>("select id from projects where owner_sub = $1", [viewer.sub]);
  const granted = await sql<{ project_id: string }>(
    `select project_id from project_grants
     where viewer_sub = $1 or ($2 <> '' and lower(email) = $2)`,
    [viewer.sub, viewer.email],
  );
  return [...new Set([...owned.map((row) => row.id), ...granted.map((row) => row.project_id)])];
}

export async function visibleTaskIds(viewer: Viewer): Promise<string[]> {
  const projectIds = await visibleProjectIds(viewer);
  const fromProjects =
    projectIds.length === 0
      ? []
      : await sql<{ id: string }>(`select id from tasks where project_id = any($1::text[])`, [projectIds]);
  const granted = await sql<{ task_id: string }>(
    `select task_id from task_grants
     where viewer_sub = $1 or ($2 <> '' and lower(email) = $2)`,
    [viewer.sub, viewer.email],
  );
  return [...new Set([...fromProjects.map((row) => row.id), ...granted.map((row) => row.task_id)])];
}
