"use client";

import { useState } from "react";
import type { ColumnSlug, Person, Priority, Task } from "@/lib/types";
import { Sheet } from "./Sheet";

export function TaskForm({
  task,
  people,
  canEdit,
  onClose,
  onSave,
  onDelete,
  inline = false,
}: {
  task?: Task | null;
  people: Person[];
  canEdit: boolean;
  onClose: () => void;
  onSave: (input: {
    title: string;
    description: string;
    columnSlug: ColumnSlug;
    assigneeSub: string | null;
    deadline: string | null;
    priority: Priority | null;
  }) => Promise<void>;
  onDelete?: () => Promise<void>;
  inline?: boolean;
}) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [columnSlug, setColumnSlug] = useState<ColumnSlug>(task?.columnSlug ?? "todo");
  const [assigneeSub, setAssigneeSub] = useState(task?.assigneeSub ?? "");
  const [deadline, setDeadline] = useState(task?.deadline ?? "");
  const [priority, setPriority] = useState(task?.priority ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!canEdit) return;
    setBusy(true);
    setError("");
    try {
      await onSave({
        title,
        description,
        columnSlug,
        assigneeSub: assigneeSub || null,
        deadline: deadline || null,
        priority: (priority || null) as Priority | null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  const form = (
      <form onSubmit={submit} className="grid gap-3">
        <label className="grid gap-1 text-sm">
          Title
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={!canEdit}
            className="tap rounded-xl border border-[var(--line)] bg-white px-3"
            required
          />
        </label>
        <label className="grid gap-1 text-sm">
          Description
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            disabled={!canEdit}
            rows={3}
            className="rounded-xl border border-[var(--line)] bg-white px-3 py-2"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">
            Column
            <select
              value={columnSlug}
              onChange={(event) => setColumnSlug(event.target.value as ColumnSlug)}
              disabled={!canEdit}
              className="tap rounded-xl border border-[var(--line)] bg-white px-3"
            >
              <option value="todo">To do</option>
              <option value="doing">Doing</option>
              <option value="done">Done</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Priority
            <select
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
              disabled={!canEdit}
              className="tap rounded-xl border border-[var(--line)] bg-white px-3"
            >
              <option value="">None</option>
              <option value="do">Do</option>
              <option value="schedule">Schedule</option>
              <option value="delegate">Delegate</option>
              <option value="later">Later</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Deadline
            <input
              type="date"
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
              disabled={!canEdit}
              className="tap rounded-xl border border-[var(--line)] bg-white px-3"
            />
          </label>
          <label className="grid gap-1 text-sm">
            Assignee
            <select
              value={assigneeSub}
              onChange={(event) => setAssigneeSub(event.target.value)}
              disabled={!canEdit}
              className="tap rounded-xl border border-[var(--line)] bg-white px-3"
            >
              <option value="">Unassigned</option>
              {people.map((person) => (
                <option key={person.sub} value={person.sub}>
                  {person.name || person.email}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error ? <p className="text-sm text-[var(--warn)]">{error}</p> : null}
        {canEdit ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="submit" disabled={busy} className="tap rounded-xl bg-[var(--accent)] px-4 text-[var(--accent-ink)]">
              Save task
            </button>
            {task && onDelete ? (
              <button
                type="button"
                className="tap rounded-xl border border-[var(--line)] px-4"
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onDelete();
                    onClose();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Could not delete");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Delete
              </button>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-[var(--muted)]">You can view this task.</p>
        )}
      </form>
  );

  if (inline) {
    return <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">{form}</div>;
  }

  return (
    <Sheet title={task ? "Task" : "New task"} onClose={onClose}>
      {form}
    </Sheet>
  );
}
