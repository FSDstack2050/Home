"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { SharedTask } from "@/lib/types";

export default function SharedPage() {
  const [tasks, setTasks] = useState<SharedTask[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ tasks: SharedTask[] }>("/api/shared")
      .then((data) => setTasks(data.tasks))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load shared tasks"));
  }, []);

  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-semibold">Shared with me</h1>
      {error ? <p className="text-sm text-[var(--warn)]">{error}</p> : null}
      <ul className="grid gap-3 sm:grid-cols-2">
        {tasks.length === 0 ? <li className="text-sm text-[var(--muted)]">No tasks have been shared with you on their own.</li> : null}
        {tasks.map((task) => (
          <li key={task.id}>
            <Link href={`/tasks/${task.id}`} className="block rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
              <p className="font-medium">{task.title}</p>
              <p className="text-sm text-[var(--muted)]">
                {task.projectName} · {task.grantRole}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
