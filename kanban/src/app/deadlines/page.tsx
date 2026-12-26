"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PriorityFilter } from "@/components/PriorityFilter";
import { api, PRIORITY_LABEL } from "@/lib/client";
import { formatDay } from "@/lib/dates";
import type { DeadlineBuckets, Task } from "@/lib/types";

function TaskList({ title, tasks }: { title: string; tasks: Task[] }) {
  return (
    <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
      <h2 className="font-semibold">
        {title} · {tasks.length}
      </h2>
      <ul className="mt-3 grid gap-2">
        {tasks.length === 0 ? <li className="text-sm text-[var(--muted)]">None</li> : null}
        {tasks.map((task) => (
          <li key={task.id}>
            <Link href={`/projects/${task.projectId}`} className="block rounded-xl border border-[var(--line)] bg-white p-3">
              <p className="font-medium">{task.title}</p>
              <p className="text-sm text-[var(--muted)]">
                {task.projectName} · {formatDay(task.deadline)}
                {task.priority ? ` · ${PRIORITY_LABEL[task.priority]}` : ""}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function DeadlinesPage() {
  const [priority, setPriority] = useState("");
  const [buckets, setBuckets] = useState<DeadlineBuckets | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const query = priority ? `?priority=${priority}` : "";
    api<DeadlineBuckets>(`/api/deadlines${query}`)
      .then(setBuckets)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load deadlines"));
  }, [priority]);

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Deadlines</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">This list is the reminder. Nothing is sent by email or push.</p>
      </div>
      <PriorityFilter value={priority} onChange={setPriority} />
      {error ? <p className="text-sm text-[var(--warn)]">{error}</p> : null}
      {buckets ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <TaskList title="Overdue" tasks={buckets.overdue} />
          <TaskList title="Next 7 days" tasks={buckets.next7} />
          <TaskList title="8 to 14 days" tasks={buckets.next14} />
        </div>
      ) : (
        <p>Loading deadlines…</p>
      )}
    </div>
  );
}
