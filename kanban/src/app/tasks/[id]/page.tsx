"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ShareForm } from "@/components/ShareForm";
import { TaskForm } from "@/components/TaskForm";
import { api } from "@/lib/client";
import type { Grant, Task } from "@/lib/types";

export default function TaskPage() {
  const params = useParams<{ id: string }>();
  const [task, setTask] = useState<(Task & { grants: Grant[]; canShare: boolean }) | null>(null);
  const [error, setError] = useState("");
  const [sharing, setSharing] = useState(false);

  async function load() {
    const data = await api<{ task: Task & { grants: Grant[]; canShare: boolean } }>(`/api/tasks/${params.id}`);
    setTask(data.task);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not open task"));
  }, [params.id]);

  if (!task) return <p>{error || "Loading task…"}</p>;

  return (
    <div className="mx-auto grid max-w-xl gap-4">
      <Link href="/shared" className="text-sm text-[var(--muted)]">
        Shared with me
      </Link>
      <h1 className="text-2xl font-semibold">{task.title}</h1>
      <p className="text-sm text-[var(--muted)]">{task.projectName}</p>
      <TaskForm
        task={task}
        people={[]}
        canEdit={task.canEdit}
        inline
        onClose={() => undefined}
        onSave={async (input) => {
          await api(`/api/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify(input) });
          await load();
        }}
      />
      {task.canShare ? (
        <button type="button" className="tap rounded-xl border border-[var(--line)] px-4" onClick={() => setSharing(true)}>
          Share task
        </button>
      ) : null}
      {sharing ? (
        <ShareForm
          title="Share task"
          grants={task.grants}
          onClose={() => setSharing(false)}
          onShare={async (email, role) => {
            const data = await api<{ grants: Grant[] }>(`/api/tasks/${task.id}/share`, {
              method: "POST",
              body: JSON.stringify({ email, role }),
            });
            await load();
            return data.grants;
          }}
          onRevoke={async (grantId) => {
            const data = await api<{ grants: Grant[] }>(`/api/tasks/${task.id}/share`, {
              method: "DELETE",
              body: JSON.stringify({ grantId }),
            });
            await load();
            return data.grants;
          }}
        />
      ) : null}
    </div>
  );
}
