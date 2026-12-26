"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CommandBox } from "@/components/CommandBox";
import { PriorityFilter } from "@/components/PriorityFilter";
import { ShareForm } from "@/components/ShareForm";
import { TaskForm } from "@/components/TaskForm";
import { api, COLUMN_LABEL, PRIORITY_LABEL, STATUS_LABEL } from "@/lib/client";
import { formatDay } from "@/lib/dates";
import type { Column, Grant, Milestone, Person, Task } from "@/lib/types";

type Board = {
  project: { id: string; name: string; role: string; canEdit: boolean; canShare: boolean };
  columns: Column[];
  tasks: Task[];
  milestones: Milestone[];
  people: Person[];
  grants: Grant[];
};

export default function ProjectPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [board, setBoard] = useState<Board | null>(null);
  const [priority, setPriority] = useState("");
  const [columnTab, setColumnTab] = useState("todo");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Task | null | "new">(null);
  const [sharingProject, setSharingProject] = useState(false);
  const [sharingTask, setSharingTask] = useState<Task | null>(null);
  const [taskGrants, setTaskGrants] = useState<Grant[]>([]);
  const [milestoneName, setMilestoneName] = useState("");
  const [milestoneDate, setMilestoneDate] = useState("");
  const [milestoneTasks, setMilestoneTasks] = useState<string[]>([]);

  async function load() {
    const data = await api<Board>(`/api/projects/${params.id}`);
    setBoard(data);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not open project"));
  }, [params.id]);

  const visibleTasks = useMemo(() => {
    if (!board) return [];
    return board.tasks.filter((task) => (priority ? task.priority === priority : true));
  }, [board, priority]);

  if (!board) {
    return <p>{error || "Loading board…"}</p>;
  }

  async function moveTask(task: Task, columnSlug: string) {
    await api(`/api/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify({ columnSlug }) });
    await load();
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <Link href="/" className="tap inline-flex items-center text-sm text-[var(--muted)]">
            All projects
          </Link>
          <h1 className="text-2xl font-semibold">{board.project.name}</h1>
          <p className="text-sm text-[var(--muted)]">Your access: {board.project.role}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {board.project.canEdit ? (
            <button type="button" className="tap rounded-xl bg-[var(--accent)] px-4 text-[var(--accent-ink)]" onClick={() => setEditing("new")}>
              Add task
            </button>
          ) : null}
          {board.project.canShare ? (
            <button type="button" className="tap rounded-xl border border-[var(--line)] px-4" onClick={() => setSharingProject(true)}>
              Share project
            </button>
          ) : null}
          <Link href={`/report?projectId=${board.project.id}`} className="tap inline-flex items-center justify-center rounded-xl border border-[var(--line)] px-4">
            Project report
          </Link>
        </div>
      </div>

      <PriorityFilter value={priority} onChange={setPriority} />

      <div className="flex gap-2 md:hidden">
        {board.columns.map((column) => (
          <button
            key={column.id}
            type="button"
            onClick={() => setColumnTab(column.slug)}
            className={`tap flex-1 rounded-xl px-2 text-sm ${
              columnTab === column.slug ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "border border-[var(--line)] bg-[var(--card)]"
            }`}
          >
            {column.name}
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {board.columns.map((column) => {
          const tasks = visibleTasks.filter((task) => task.columnSlug === column.slug);
          return (
            <section
              key={column.id}
              onDragOver={(event) => event.preventDefault()}
              onDrop={async (event) => {
                const taskId = event.dataTransfer.getData("text/plain");
                const task = board.tasks.find((item) => item.id === taskId);
                if (task?.canEdit) await moveTask(task, column.slug);
              }}
              className={`rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3 ${
                columnTab === column.slug ? "block" : "hidden md:block"
              }`}
            >
              <h2 className="mb-3 font-semibold">
                {column.name} · {tasks.length}
              </h2>
              <ul className="grid gap-2">
                {tasks.map((task) => (
                  <li
                    key={task.id}
                    draggable={task.canEdit}
                    onDragStart={(event) => event.dataTransfer.setData("text/plain", task.id)}
                    className="rounded-xl border border-[var(--line)] bg-white p-3"
                  >
                    <button type="button" className="w-full text-left" onClick={() => setEditing(task)}>
                      <p className="font-medium">{task.title}</p>
                      <p className="mt-1 text-sm text-[var(--muted)]">
                        {task.priority ? PRIORITY_LABEL[task.priority] : "No priority"} · {formatDay(task.deadline)}
                        {task.overdue ? " · Overdue" : ""}
                      </p>
                    </button>
                    {task.canEdit ? (
                      <div className="mt-2 flex flex-col gap-2 lg:flex-row">
                        <label className="sr-only" htmlFor={`move-${task.id}`}>
                          Move {task.title}
                        </label>
                        <select
                          id={`move-${task.id}`}
                          value={task.columnSlug}
                          onChange={(event) => moveTask(task, event.target.value)}
                          className="tap w-full rounded-xl border border-[var(--line)] px-2 text-sm"
                        >
                          <option value="todo">To do</option>
                          <option value="doing">Doing</option>
                          <option value="done">Done</option>
                        </select>
                        {board.project.canShare ? (
                          <button
                            type="button"
                            className="tap shrink-0 rounded-xl border border-[var(--line)] px-4 text-sm"
                            onClick={async () => {
                              const data = await api<{ grants: Grant[] }>(`/api/tasks/${task.id}/share`);
                              setTaskGrants(data.grants);
                              setSharingTask(task);
                            }}
                          >
                            Share
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <CommandBox
        projectId={board.project.id}
        onApplied={async () => {
          await load();
        }}
      />

      <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
        <h2 className="font-semibold">Milestones</h2>
        {board.project.canEdit ? (
          <form
            className="mt-3 grid gap-2 md:grid-cols-2"
            onSubmit={async (event) => {
              event.preventDefault();
              await api(`/api/projects/${board.project.id}/milestones`, {
                method: "POST",
                body: JSON.stringify({ name: milestoneName, targetDate: milestoneDate, taskIds: milestoneTasks }),
              });
              setMilestoneName("");
              setMilestoneDate("");
              setMilestoneTasks([]);
              await load();
            }}
          >
            <input
              value={milestoneName}
              onChange={(event) => setMilestoneName(event.target.value)}
              placeholder="Milestone name"
              className="tap w-full min-w-0 rounded-xl border border-[var(--line)] bg-white px-3"
              required
            />
            <input
              type="date"
              value={milestoneDate}
              onChange={(event) => setMilestoneDate(event.target.value)}
              className="tap w-full min-w-0 rounded-xl border border-[var(--line)] bg-white px-3"
              required
            />
            <fieldset className="md:col-span-2">
              <legend className="text-sm text-[var(--muted)]">Linked tasks</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {board.tasks.map((task) => (
                  <label key={task.id} className="tap flex items-center gap-2 rounded-full border border-[var(--line)] px-3 text-sm">
                    <input
                      type="checkbox"
                      checked={milestoneTasks.includes(task.id)}
                      onChange={(event) =>
                        setMilestoneTasks((current) =>
                          event.target.checked ? [...current, task.id] : current.filter((id) => id !== task.id),
                        )
                      }
                    />
                    {task.title}
                  </label>
                ))}
              </div>
            </fieldset>
            <button type="submit" className="tap rounded-xl bg-[var(--accent)] px-4 text-[var(--accent-ink)] md:col-span-2">
              Add milestone
            </button>
          </form>
        ) : null}
        <ul className="mt-4 grid gap-2">
          {board.milestones.map((milestone) => (
            <li key={milestone.id} className="rounded-xl border border-[var(--line)] bg-white p-3">
              <p className="font-medium">{milestone.name}</p>
              <p className="text-sm text-[var(--muted)]">
                {STATUS_LABEL[milestone.status]} · {formatDay(milestone.targetDate)} · {milestone.doneCount}/{milestone.linkedCount} done
              </p>
            </li>
          ))}
        </ul>
      </section>

      {board.project.canShare ? (
        <button
          type="button"
          className="tap rounded-xl border border-[var(--line)] px-4 text-[var(--warn)]"
          onClick={async () => {
            if (!window.confirm(`Delete ${board.project.name}? This removes its tasks and milestones.`)) return;
            await api(`/api/projects/${board.project.id}`, { method: "DELETE" });
            router.push("/");
          }}
        >
          Delete project
        </button>
      ) : null}

      {editing ? (
        <TaskForm
          task={editing === "new" ? null : editing}
          people={board.people}
          canEdit={editing === "new" ? board.project.canEdit : editing.canEdit}
          onClose={() => setEditing(null)}
          onSave={async (input) => {
            if (editing === "new") {
              await api(`/api/projects/${board.project.id}/tasks`, { method: "POST", body: JSON.stringify(input) });
            } else {
              await api(`/api/tasks/${editing.id}`, { method: "PATCH", body: JSON.stringify(input) });
            }
            setColumnTab(input.columnSlug);
            await load();
          }}
          onDelete={
            editing !== "new" && board.project.canEdit
              ? async () => {
                  await api(`/api/tasks/${editing.id}`, { method: "DELETE" });
                  await load();
                }
              : undefined
          }
        />
      ) : null}

      {sharingProject ? (
        <ShareForm
          title="Share project"
          grants={board.grants}
          onClose={() => setSharingProject(false)}
          onShare={async (email, role) => {
            const data = await api<{ grants: Grant[] }>(`/api/projects/${board.project.id}/share`, {
              method: "POST",
              body: JSON.stringify({ email, role }),
            });
            await load();
            return data.grants;
          }}
          onRevoke={async (grantId) => {
            const data = await api<{ grants: Grant[] }>(`/api/projects/${board.project.id}/share`, {
              method: "DELETE",
              body: JSON.stringify({ grantId }),
            });
            await load();
            return data.grants;
          }}
        />
      ) : null}

      {sharingTask ? (
        <ShareForm
          title={`Share ${sharingTask.title}`}
          grants={taskGrants}
          onClose={() => setSharingTask(null)}
          onShare={async (email, role) => {
            const data = await api<{ grants: Grant[] }>(`/api/tasks/${sharingTask.id}/share`, {
              method: "POST",
              body: JSON.stringify({ email, role }),
            });
            return data.grants;
          }}
          onRevoke={async (grantId) => {
            const data = await api<{ grants: Grant[] }>(`/api/tasks/${sharingTask.id}/share`, {
              method: "DELETE",
              body: JSON.stringify({ grantId }),
            });
            return data.grants;
          }}
        />
      ) : null}
      {error ? <p className="text-sm text-[var(--warn)]">{error}</p> : null}
      <p className="sr-only">{COLUMN_LABEL.todo}</p>
    </div>
  );
}
