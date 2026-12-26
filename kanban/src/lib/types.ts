export const COLUMN_SLUGS = ["todo", "doing", "done"] as const;
export type ColumnSlug = (typeof COLUMN_SLUGS)[number];

export const PRIORITIES = ["do", "schedule", "delegate", "later"] as const;
export type Priority = (typeof PRIORITIES)[number];

export type GrantRole = "view" | "edit";
export type AccessRole = "owner" | "edit" | "view";

export type Person = {
  sub: string;
  email: string;
  name: string;
};

export type ProjectSummary = {
  id: string;
  name: string;
  ownerSub: string;
  createdAt: string;
  role: AccessRole;
  taskCount: number;
  overdueCount: number;
};

export type Column = {
  id: string;
  projectId: string;
  slug: ColumnSlug;
  name: string;
  position: number;
};

export type Task = {
  id: string;
  projectId: string;
  projectName: string;
  columnId: string;
  columnSlug: ColumnSlug;
  title: string;
  description: string;
  assigneeSub: string | null;
  assigneeName: string | null;
  deadline: string | null;
  priority: Priority | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  canEdit: boolean;
  overdue: boolean;
};

export type MilestoneStatus = "done" | "missed" | "at_risk" | "on_track";

export type Milestone = {
  id: string;
  projectId: string;
  name: string;
  targetDate: string;
  note: string;
  markedDone: boolean;
  taskIds: string[];
  status: MilestoneStatus;
  doneCount: number;
  linkedCount: number;
  overdueLinked: number;
};

export type Grant = {
  id: string;
  email: string;
  viewerSub: string | null;
  role: GrantRole;
  name: string | null;
};

export type SharedTask = Task & {
  grantRole: GrantRole;
};

export type DeadlineBuckets = {
  overdue: Task[];
  next7: Task[];
  next14: Task[];
};

export type ProjectReport = {
  projectId: string;
  projectName: string;
  milestones: Milestone[];
  overdueTasks: Task[];
  upcomingDeadlines: Task[];
  doneShare: number;
  taskCount: number;
  doneCount: number;
};

export type HomeReport = {
  projects: ProjectReport[];
  overdueCount: number;
  upcomingCount: number;
  milestoneCounts: Record<MilestoneStatus, number>;
};

export type NlAction =
  | {
      type: "add";
      projectId: string;
      projectName: string;
      title: string;
      description?: string;
      deadline?: string | null;
      priority?: Priority | null;
      columnSlug?: ColumnSlug;
    }
  | {
      type: "find";
      query: string;
      projectId?: string;
      projectName?: string;
      overdue?: boolean;
      priority?: Priority | null;
    }
  | {
      type: "filter";
      projectId?: string;
      projectName?: string;
      priority?: Priority | null;
      overdue?: boolean;
    }
  | {
      type: "move";
      taskId: string;
      taskTitle: string;
      projectId: string;
      projectName: string;
      columnSlug: ColumnSlug;
    }
  | {
      type: "update";
      taskId: string;
      taskTitle: string;
      projectId: string;
      projectName: string;
      deadline?: string | null;
      priority?: Priority | null;
      title?: string;
    };

export type NlPreview = {
  summary: string;
  action: NlAction;
  matches?: Task[];
  usedModel: boolean;
};
