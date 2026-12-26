create table if not exists people (
  sub text primary key,
  email text not null default '',
  name text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists projects (
  id text primary key,
  name text not null,
  owner_sub text not null,
  created_at timestamptz not null default now()
);

create table if not exists columns (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  slug text not null,
  name text not null,
  position integer not null,
  unique (project_id, slug)
);

create table if not exists tasks (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  column_id text not null references columns(id),
  title text not null,
  description text not null default '',
  assignee_sub text,
  deadline date,
  priority text,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists milestones (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  name text not null,
  target_date date not null,
  note text not null default '',
  marked_done boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists milestone_tasks (
  milestone_id text not null references milestones(id) on delete cascade,
  task_id text not null references tasks(id) on delete cascade,
  primary key (milestone_id, task_id)
);

create table if not exists project_grants (
  id text primary key,
  project_id text not null references projects(id) on delete cascade,
  email text not null,
  viewer_sub text,
  role text not null,
  created_at timestamptz not null default now(),
  unique (project_id, email)
);

create table if not exists task_grants (
  id text primary key,
  task_id text not null references tasks(id) on delete cascade,
  email text not null,
  viewer_sub text,
  role text not null,
  created_at timestamptz not null default now(),
  unique (task_id, email)
);

create index if not exists people_email_idx on people (email);
create index if not exists projects_owner_idx on projects (owner_sub);
create index if not exists columns_project_idx on columns (project_id);
create index if not exists tasks_project_idx on tasks (project_id);
create index if not exists tasks_column_idx on tasks (column_id);
create index if not exists tasks_deadline_idx on tasks (deadline);
create index if not exists milestones_project_idx on milestones (project_id);
create index if not exists project_grants_viewer_idx on project_grants (viewer_sub);
create index if not exists project_grants_email_idx on project_grants (email);
create index if not exists task_grants_viewer_idx on task_grants (viewer_sub);
create index if not exists task_grants_email_idx on task_grants (email);
