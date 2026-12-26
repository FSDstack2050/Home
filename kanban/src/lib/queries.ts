import { randomUUID } from "node:crypto";
import { asDateString, asIso, isOverdue, todayIso, addDaysIso, daysBetween } from "./dates";
import { sql } from "./db";
import { projectAccess, taskAccess, visibleProjectIds, visibleTaskIds } from "./permissions";
import type {
  AccessRole,
  Column,
  ColumnSlug,
  DeadlineBuckets,
  Grant,
  GrantRole,
  HomeReport,
  Milestone,
  MilestoneStatus,
  Person,
  Priority,
  ProjectReport,
  ProjectSummary,
  SharedTask,
  Task,
} from "./types";
import { COLUMN_SLUGS, PRIORITIES } from "./types";
import type { Viewer } from "./viewer";

type TaskRow = {
  id: string;
  project_id: string;
  project_name: string;
  column_id: string;
  column_slug: ColumnSlug;
  title: string;
  description: string;
  assignee_sub: string | null;
  assignee_name: string | null;
  deadline: unknown;
  priority: string | null;
  created_by: string;
  created_at: unknown;
  updated_at: unknown;
};

const TASK_SELECT = `
  select t.id, t.project_id, p.name as project_name, t.column_id, c.slug as column_slug,
         t.title, t.description, t.assignee_sub, pe.name as assignee_name, t.deadline::text as deadline,
         t.priority, t.created_by, t.created_at, t.updated_at
  from tasks t
  join projects p on p.id = t.project_id
  join columns c on c.id = t.column_id
  left join people pe on pe.sub = t.assignee_sub
`;

export function isPriority(value: unknown): value is Priority {
  return typeof value === "string" && (PRIORITIES as readonly string[]).includes(value);
}

export function isColumnSlug(value: unknown): value is ColumnSlug {
  return typeof value === "string" && (COLUMN_SLUGS as readonly string[]).includes(value);
}

export function isGrantRole(value: unknown): value is GrantRole {
  return value === "view" || value === "edit";
}

async function mapTask(viewer: Viewer, row: TaskRow): Promise<Task> {
  const access = await taskAccess(viewer, row.id);
  const deadline = asDateString(row.deadline);
  return {
    id: row.id,
    projectId: row.project_id,
    projectName: row.project_name,
    columnId: row.column_id,
    columnSlug: row.column_slug,
    title: row.title,
    description: row.description,
    assigneeSub: row.assignee_sub,
    assigneeName: row.assignee_name,
    deadline,
    priority: isPriority(row.priority) ? row.priority : null,
    createdBy: row.created_by,
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.updated_at),
    canEdit: Boolean(access?.canEdit),
    overdue: isOverdue(deadline, row.column_slug),
  };
}

export async function listPeopleForProject(projectId: string): Promise<Person[]> {
  const owner = await sql<{ owner_sub: string }>("select owner_sub from projects where id = $1", [projectId]);
  const grants = await sql<{ viewer_sub: string | null }>(
    "select viewer_sub from project_grants where project_id = $1 and viewer_sub is not null",
    [projectId],
  );
  const subs = [...new Set([owner[0]?.owner_sub, ...grants.map((g) => g.viewer_sub)].filter(Boolean))] as string[];
  if (subs.length === 0) return [];
  return sql<Person>("select sub, email, name from people where sub = any($1::text[]) order by name", [subs]);
}

export async function listProjects(viewer: Viewer): Promise<ProjectSummary[]> {
  const ids = await visibleProjectIds(viewer);
  if (ids.length === 0) return [];
  const rows = await sql<{
    id: string;
    name: string;
    owner_sub: string;
    created_at: unknown;
    task_count: string | number;
    overdue_count: string | number;
  }>(
    `select p.id, p.name, p.owner_sub, p.created_at,
            count(t.id) as task_count,
            count(t.id) filter (
              where t.deadline is not null and t.deadline < $2::date and c.slug <> 'done'
            ) as overdue_count
     from projects p
     left join tasks t on t.project_id = p.id
     left join columns c on c.id = t.column_id
     where p.id = any($1::text[])
     group by p.id
     order by p.created_at desc`,
    [ids, todayIso()],
  );
  const summaries: ProjectSummary[] = [];
  for (const row of rows) {
    const access = await projectAccess(viewer, row.id);
    summaries.push({
      id: row.id,
      name: row.name,
      ownerSub: row.owner_sub,
      createdAt: asIso(row.created_at),
      role: (access?.role ?? "view") as AccessRole,
      taskCount: Number(row.task_count),
      overdueCount: Number(row.overdue_count),
    });
  }
  return summaries;
}

export async function createProject(viewer: Viewer, name: string): Promise<ProjectSummary> {
  const id = randomUUID();
  await sql("insert into projects (id, name, owner_sub) values ($1, $2, $3)", [id, name, viewer.sub]);
  const columns: Array<[ColumnSlug, string, number]> = [
    ["todo", "To do", 0],
    ["doing", "Doing", 1],
    ["done", "Done", 2],
  ];
  for (const [slug, label, position] of columns) {
    await sql("insert into columns (id, project_id, slug, name, position) values ($1, $2, $3, $4, $5)", [
      randomUUID(),
      id,
      slug,
      label,
      position,
    ]);
  }
  return {
    id,
    name,
    ownerSub: viewer.sub,
    createdAt: new Date().toISOString(),
    role: "owner",
    taskCount: 0,
    overdueCount: 0,
  };
}

export async function renameProject(projectId: string, name: string): Promise<void> {
  await sql("update projects set name = $2 where id = $1", [projectId, name]);
}

export async function deleteProject(projectId: string): Promise<void> {
  await sql("delete from projects where id = $1", [projectId]);
}

export async function getProjectBoard(viewer: Viewer, projectId: string) {
  const access = await projectAccess(viewer, projectId);
  if (!access?.canSeeProject) return null;
  const projects = await sql<{ id: string; name: string; owner_sub: string; created_at: unknown }>(
    "select id, name, owner_sub, created_at from projects where id = $1",
    [projectId],
  );
  const project = projects[0];
  if (!project) return null;
  const columns = await sql<{
    id: string;
    project_id: string;
    slug: ColumnSlug;
    name: string;
    position: number;
  }>("select id, project_id, slug, name, position from columns where project_id = $1 order by position", [projectId]);
  const taskRows = await sql<TaskRow>(`${TASK_SELECT} where t.project_id = $1 order by t.created_at`, [projectId]);
  const tasks: Task[] = [];
  for (const row of taskRows) tasks.push(await mapTask(viewer, row));
  const milestones = await listMilestones(projectId, tasks);
  const people = await listPeopleForProject(projectId);
  const grants = access.canShare ? await listProjectGrants(projectId) : [];
  return {
    project: {
      id: project.id,
      name: project.name,
      ownerSub: project.owner_sub,
      createdAt: asIso(project.created_at),
      role: access.role,
      canEdit: access.canEditProject,
      canShare: access.canShare,
    },
    columns: columns.map(
      (column): Column => ({
        id: column.id,
        projectId: column.project_id,
        slug: column.slug,
        name: column.name,
        position: column.position,
      }),
    ),
    tasks,
    milestones,
    people,
    grants,
  };
}

export async function getTask(viewer: Viewer, taskId: string): Promise<(Task & { grants: Grant[]; canShare: boolean }) | null> {
  const access = await taskAccess(viewer, taskId);
  if (!access?.canSee) return null;
  const rows = await sql<TaskRow>(`${TASK_SELECT} where t.id = $1`, [taskId]);
  if (!rows[0]) return null;
  const task = await mapTask(viewer, rows[0]);
  const project = await projectAccess(viewer, task.projectId);
  return {
    ...task,
    grants: project?.canShare ? await listTaskGrants(taskId) : [],
    canShare: Boolean(project?.canShare),
  };
}

export async function createTask(
  viewer: Viewer,
  projectId: string,
  input: {
    title: string;
    description?: string;
    columnSlug?: ColumnSlug;
    assigneeSub?: string | null;
    deadline?: string | null;
    priority?: Priority | null;
  },
): Promise<Task | null> {
  const slug = input.columnSlug ?? "todo";
  const columns = await sql<{ id: string }>("select id from columns where project_id = $1 and slug = $2", [
    projectId,
    slug,
  ]);
  if (!columns[0]) return null;
  const id = randomUUID();
  await sql(
    `insert into tasks (id, project_id, column_id, title, description, assignee_sub, deadline, priority, created_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      id,
      projectId,
      columns[0].id,
      input.title,
      input.description ?? "",
      input.assigneeSub ?? null,
      input.deadline ?? null,
      input.priority ?? null,
      viewer.sub,
    ],
  );
  return getTask(viewer, id);
}

export async function updateTask(
  viewer: Viewer,
  taskId: string,
  input: {
    title?: string;
    description?: string;
    columnSlug?: ColumnSlug;
    assigneeSub?: string | null;
    deadline?: string | null;
    priority?: Priority | null;
  },
): Promise<Task | null> {
  const current = await getTask(viewer, taskId);
  if (!current) return null;
  let columnId = current.columnId;
  if (input.columnSlug) {
    const columns = await sql<{ id: string }>("select id from columns where project_id = $1 and slug = $2", [
      current.projectId,
      input.columnSlug,
    ]);
    if (!columns[0]) return null;
    columnId = columns[0].id;
  }
  await sql(
    `update tasks set
       title = $2,
       description = $3,
       column_id = $4,
       assignee_sub = $5,
       deadline = $6,
       priority = $7,
       updated_at = now()
     where id = $1`,
    [
      taskId,
      input.title ?? current.title,
      input.description ?? current.description,
      columnId,
      input.assigneeSub === undefined ? current.assigneeSub : input.assigneeSub,
      input.deadline === undefined ? current.deadline : input.deadline,
      input.priority === undefined ? current.priority : input.priority,
    ],
  );
  return getTask(viewer, taskId);
}

export async function deleteTask(taskId: string): Promise<void> {
  await sql("delete from milestone_tasks where task_id = $1", [taskId]);
  await sql("delete from task_grants where task_id = $1", [taskId]);
  await sql("delete from tasks where id = $1", [taskId]);
}

export async function listSharedTasks(viewer: Viewer): Promise<SharedTask[]> {
  const projectIds = await visibleProjectIds(viewer);
  const grants = await sql<{ task_id: string; role: GrantRole }>(
    `select task_id, role from task_grants
     where viewer_sub = $1 or ($2 <> '' and lower(email) = $2)`,
    [viewer.sub, viewer.email],
  );
  const shared: SharedTask[] = [];
  for (const grant of grants) {
    const rows = await sql<TaskRow>(`${TASK_SELECT} where t.id = $1`, [grant.task_id]);
    if (!rows[0]) continue;
    if (projectIds.includes(rows[0].project_id)) continue;
    const task = await mapTask(viewer, rows[0]);
    shared.push({ ...task, grantRole: grant.role });
  }
  return shared;
}

export async function listVisibleTasks(viewer: Viewer): Promise<Task[]> {
  const ids = await visibleTaskIds(viewer);
  if (ids.length === 0) return [];
  const rows = await sql<TaskRow>(`${TASK_SELECT} where t.id = any($1::text[]) order by t.deadline nulls last, t.title`, [
    ids,
  ]);
  const tasks: Task[] = [];
  for (const row of rows) tasks.push(await mapTask(viewer, row));
  return tasks;
}

export async function deadlineBuckets(viewer: Viewer, priority?: Priority | null): Promise<DeadlineBuckets> {
  const today = todayIso();
  const in7 = addDaysIso(today, 7);
  const in14 = addDaysIso(today, 14);
  const tasks = (await listVisibleTasks(viewer)).filter((task) => {
    if (task.columnSlug === "done") return false;
    if (priority && task.priority !== priority) return false;
    return Boolean(task.deadline);
  });
  return {
    overdue: tasks.filter((task) => task.deadline && task.deadline < today),
    next7: tasks.filter((task) => task.deadline && task.deadline >= today && task.deadline <= in7),
    next14: tasks.filter((task) => task.deadline && task.deadline > in7 && task.deadline <= in14),
  };
}

function milestoneStatus(milestone: {
  markedDone: boolean;
  targetDate: string;
  linked: Task[];
}): MilestoneStatus {
  const today = todayIso();
  const allDone = milestone.linked.length > 0 && milestone.linked.every((task) => task.columnSlug === "done");
  if (milestone.markedDone || allDone) return "done";
  if (milestone.targetDate < today) return "missed";
  const soon = daysBetween(today, milestone.targetDate) <= 7;
  const overdueLinked = milestone.linked.some((task) => task.overdue);
  if (soon || overdueLinked) return "at_risk";
  return "on_track";
}

export async function listMilestones(projectId: string, tasks?: Task[]): Promise<Milestone[]> {
  const rows = await sql<{
    id: string;
    project_id: string;
    name: string;
    target_date: unknown;
    note: string;
    marked_done: boolean;
  }>("select id, project_id, name, target_date::text as target_date, note, marked_done from milestones where project_id = $1 order by target_date", [
    projectId,
  ]);
  const links = await sql<{ milestone_id: string; task_id: string }>(
    `select mt.milestone_id, mt.task_id
     from milestone_tasks mt
     join milestones m on m.id = mt.milestone_id
     where m.project_id = $1`,
    [projectId],
  );
  const projectTasks =
    tasks ??
    (await sql<TaskRow>(`${TASK_SELECT} where t.project_id = $1`, [projectId])).map((row) => ({
      id: row.id,
      columnSlug: row.column_slug,
      overdue: isOverdue(asDateString(row.deadline), row.column_slug),
    }));
  return rows.map((row) => {
    const taskIds = links.filter((link) => link.milestone_id === row.id).map((link) => link.task_id);
    const linked = projectTasks.filter((task) => taskIds.includes(task.id)) as Task[];
    const targetDate = asDateString(row.target_date) ?? todayIso();
    const doneCount = linked.filter((task) => task.columnSlug === "done").length;
    return {
      id: row.id,
      projectId: row.project_id,
      name: row.name,
      targetDate,
      note: row.note,
      markedDone: row.marked_done,
      taskIds,
      status: milestoneStatus({ markedDone: row.marked_done, targetDate, linked }),
      doneCount,
      linkedCount: linked.length,
      overdueLinked: linked.filter((task) => task.overdue).length,
    };
  });
}

export async function createMilestone(
  projectId: string,
  input: { name: string; targetDate: string; note?: string; taskIds?: string[] },
): Promise<void> {
  const id = randomUUID();
  await sql("insert into milestones (id, project_id, name, target_date, note) values ($1, $2, $3, $4, $5)", [
    id,
    projectId,
    input.name,
    input.targetDate,
    input.note ?? "",
  ]);
  await setMilestoneTasks(id, projectId, input.taskIds ?? []);
}

export async function updateMilestone(
  milestoneId: string,
  projectId: string,
  input: { name?: string; targetDate?: string; note?: string; markedDone?: boolean; taskIds?: string[] },
): Promise<void> {
  const rows = await sql<{ name: string; target_date: unknown; note: string; marked_done: boolean }>(
    "select name, target_date::text as target_date, note, marked_done from milestones where id = $1 and project_id = $2",
    [milestoneId, projectId],
  );
  const current = rows[0];
  if (!current) return;
  await sql(
    `update milestones set name = $3, target_date = $4, note = $5, marked_done = $6
     where id = $1 and project_id = $2`,
    [
      milestoneId,
      projectId,
      input.name ?? current.name,
      input.targetDate ?? asDateString(current.target_date),
      input.note ?? current.note,
      input.markedDone ?? current.marked_done,
    ],
  );
  if (input.taskIds) await setMilestoneTasks(milestoneId, projectId, input.taskIds);
}

export async function deleteMilestone(milestoneId: string, projectId: string): Promise<void> {
  await sql("delete from milestone_tasks where milestone_id = $1", [milestoneId]);
  await sql("delete from milestones where id = $1 and project_id = $2", [milestoneId, projectId]);
}

async function setMilestoneTasks(milestoneId: string, projectId: string, taskIds: string[]): Promise<void> {
  await sql("delete from milestone_tasks where milestone_id = $1", [milestoneId]);
  for (const taskId of taskIds) {
    const belongs = await sql("select id from tasks where id = $1 and project_id = $2", [taskId, projectId]);
    if (!belongs[0]) continue;
    await sql("insert into milestone_tasks (milestone_id, task_id) values ($1, $2)", [milestoneId, taskId]);
  }
}

export async function listProjectGrants(projectId: string): Promise<Grant[]> {
  return sql<Grant>(
    `select g.id, g.email, g.viewer_sub as "viewerSub", g.role, p.name
     from project_grants g
     left join people p on p.sub = g.viewer_sub
     where g.project_id = $1
     order by g.email`,
    [projectId],
  );
}

export async function listTaskGrants(taskId: string): Promise<Grant[]> {
  return sql<Grant>(
    `select g.id, g.email, g.viewer_sub as "viewerSub", g.role, p.name
     from task_grants g
     left join people p on p.sub = g.viewer_sub
     where g.task_id = $1
     order by g.email`,
    [taskId],
  );
}

export async function upsertProjectGrant(projectId: string, email: string, role: GrantRole): Promise<void> {
  const people = await sql<{ sub: string }>("select sub from people where email = $1 limit 1", [email]);
  await sql(
    `insert into project_grants (id, project_id, email, viewer_sub, role)
     values ($1, $2, $3, $4, $5)
     on conflict (project_id, email) do update set role = excluded.role, viewer_sub = coalesce(project_grants.viewer_sub, excluded.viewer_sub)`,
    [randomUUID(), projectId, email, people[0]?.sub ?? null, role],
  );
}

export async function upsertTaskGrant(taskId: string, email: string, role: GrantRole): Promise<void> {
  const people = await sql<{ sub: string }>("select sub from people where email = $1 limit 1", [email]);
  await sql(
    `insert into task_grants (id, task_id, email, viewer_sub, role)
     values ($1, $2, $3, $4, $5)
     on conflict (task_id, email) do update set role = excluded.role, viewer_sub = coalesce(task_grants.viewer_sub, excluded.viewer_sub)`,
    [randomUUID(), taskId, email, people[0]?.sub ?? null, role],
  );
}

export async function deleteProjectGrant(projectId: string, grantId: string): Promise<void> {
  await sql("delete from project_grants where id = $1 and project_id = $2", [grantId, projectId]);
}

export async function deleteTaskGrant(taskId: string, grantId: string): Promise<void> {
  await sql("delete from task_grants where id = $1 and task_id = $2", [grantId, taskId]);
}

export async function projectReport(viewer: Viewer, projectId: string): Promise<ProjectReport | null> {
  const board = await getProjectBoard(viewer, projectId);
  if (!board) return null;
  const today = todayIso();
  const in14 = addDaysIso(today, 14);
  const doneCount = board.tasks.filter((task) => task.columnSlug === "done").length;
  return {
    projectId,
    projectName: board.project.name,
    milestones: board.milestones,
    overdueTasks: board.tasks.filter((task) => task.overdue),
    upcomingDeadlines: board.tasks.filter(
      (task) => task.deadline && task.columnSlug !== "done" && task.deadline >= today && task.deadline <= in14,
    ),
    doneShare: board.tasks.length === 0 ? 0 : doneCount / board.tasks.length,
    taskCount: board.tasks.length,
    doneCount,
  };
}

export async function homeReport(viewer: Viewer): Promise<HomeReport> {
  const projects = await listProjects(viewer);
  const reports: ProjectReport[] = [];
  for (const project of projects) {
    const report = await projectReport(viewer, project.id);
    if (report) reports.push(report);
  }
  const milestoneCounts: Record<MilestoneStatus, number> = { done: 0, missed: 0, at_risk: 0, on_track: 0 };
  for (const report of reports) {
    for (const milestone of report.milestones) milestoneCounts[milestone.status] += 1;
  }
  return {
    projects: reports,
    overdueCount: reports.reduce((sum, report) => sum + report.overdueTasks.length, 0),
    upcomingCount: reports.reduce((sum, report) => sum + report.upcomingDeadlines.length, 0),
    milestoneCounts,
  };
}

export async function findTasks(viewer: Viewer, query: string, projectId?: string): Promise<Task[]> {
  const tasks = await listVisibleTasks(viewer);
  const needle = query.trim().toLowerCase();
  return tasks.filter((task) => {
    if (projectId && task.projectId !== projectId) return false;
    if (!needle) return true;
    return `${task.title} ${task.description} ${task.projectName}`.toLowerCase().includes(needle);
  });
}
