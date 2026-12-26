"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CommandBox } from "@/components/CommandBox";
import { api } from "@/lib/client";
import type { ProjectSummary, SharedTask } from "@/lib/types";

export default function HomePage() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [shared, setShared] = useState<SharedTask[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const [projectData, sharedData] = await Promise.all([
      api<{ projects: ProjectSummary[] }>("/api/projects"),
      api<{ tasks: SharedTask[] }>("/api/shared"),
    ]);
    setProjects(projectData.projects);
    setShared(sharedData.tasks);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load"));
  }, []);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]">
      <div className="grid gap-4">
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
          <h1 className="text-2xl font-semibold">Projects</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Anyone who can open this private app can create and own projects, then share them with other people who can open the app.
          </p>
          <form
            className="mt-3 flex flex-col gap-2 sm:flex-row"
            onSubmit={async (event) => {
              event.preventDefault();
              setError("");
              try {
                await api("/api/projects", { method: "POST", body: JSON.stringify({ name }) });
                setName("");
                await load();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Could not create project");
              }
            }}
          >
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="New project name"
              className="tap w-full rounded-xl border border-[var(--line)] bg-white px-3"
            />
            <button type="submit" className="tap rounded-xl bg-[var(--accent)] px-4 text-[var(--accent-ink)]">
              Create project
            </button>
          </form>
          {error ? <p className="mt-2 text-sm text-[var(--warn)]">{error}</p> : null}
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {projects.map((project) => (
              <li key={project.id}>
                <Link href={`/projects/${project.id}`} className="block rounded-2xl border border-[var(--line)] bg-white p-4">
                  <p className="font-medium">{project.name}</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {project.taskCount} tasks · {project.overdueCount} overdue · {project.role}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <CommandBox onApplied={load} />
      </div>
      <aside className="grid gap-4 self-start">
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
          <h2 className="font-semibold">Shared with me</h2>
          <ul className="mt-3 space-y-2">
            {shared.length === 0 ? <li className="text-sm text-[var(--muted)]">No single tasks shared yet.</li> : null}
            {shared.map((task) => (
              <li key={task.id}>
                <Link href={`/tasks/${task.id}`} className="block rounded-xl border border-[var(--line)] bg-white p-3">
                  <p className="font-medium">{task.title}</p>
                  <p className="text-sm text-[var(--muted)]">
                    {task.projectName} · {task.grantRole}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
          <h2 className="font-semibold">Reminders</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Deadlines stay in this app. Open the deadline list for overdue work and the next two weeks.
          </p>
          <Link href="/deadlines" className="tap mt-3 inline-flex items-center rounded-xl border border-[var(--line)] px-4">
            Open deadlines
          </Link>
        </section>
      </aside>
    </div>
  );
}
