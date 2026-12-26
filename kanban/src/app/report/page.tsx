"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { STATUS_LABEL } from "@/lib/client";
import { api } from "@/lib/client";
import { formatDay } from "@/lib/dates";
import type { HomeReport, ProjectReport } from "@/lib/types";

function ReportBody() {
  const search = useSearchParams();
  const projectId = search.get("projectId");
  const [home, setHome] = useState<HomeReport | null>(null);
  const [project, setProject] = useState<ProjectReport | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const path = projectId ? `/api/report?projectId=${projectId}` : "/api/report";
    api<{ report: HomeReport | ProjectReport }>(path)
      .then((data) => {
        if (projectId) setProject(data.report as ProjectReport);
        else setHome(data.report as HomeReport);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load report"));
  }, [projectId]);

  if (error) return <p className="text-[var(--warn)]">{error}</p>;
  if (project) return <ProjectReportView report={project} />;
  if (home) return <HomeReportView report={home} />;
  return <p>Loading report…</p>;
}

function HomeReportView({ report }: { report: HomeReport }) {
  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-semibold">Report</h1>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Overdue tasks" value={report.overdueCount} />
        <Stat label="Due in 14 days" value={report.upcomingCount} />
        <Stat label="Missed milestones" value={report.milestoneCounts.missed} />
        <Stat label="At risk" value={report.milestoneCounts.at_risk} />
      </div>
      <div className="grid gap-3">
        {report.projects.map((project) => (
          <ProjectReportView key={project.projectId} report={project} compact />
        ))}
      </div>
    </div>
  );
}

function ProjectReportView({ report, compact = false }: { report: ProjectReport; compact?: boolean }) {
  return (
    <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-semibold">{compact ? report.projectName : `${report.projectName} report`}</h2>
        <Link href={`/projects/${report.projectId}`} className="tap inline-flex items-center text-sm text-[var(--accent)]">
          Open board
        </Link>
      </div>
      <p className="mt-2 text-sm text-[var(--muted)]">
        {report.doneCount}/{report.taskCount} tasks done · {Math.round(report.doneShare * 100)}%
      </p>
      <ul className="mt-3 grid gap-2">
        {report.milestones.length === 0 ? <li className="text-sm text-[var(--muted)]">No milestones yet.</li> : null}
        {report.milestones.map((milestone) => (
          <li key={milestone.id} className="rounded-xl border border-[var(--line)] bg-white p-3">
            <p className="font-medium">{milestone.name}</p>
            <p className="text-sm text-[var(--muted)]">
              {STATUS_LABEL[milestone.status]} · {formatDay(milestone.targetDate)} · {milestone.doneCount}/
              {milestone.linkedCount} linked tasks done · {milestone.overdueLinked} overdue
            </p>
          </li>
        ))}
      </ul>
      {!compact ? (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div>
            <h3 className="font-medium">Overdue</h3>
            <ul className="mt-2 space-y-1 text-sm">
              {report.overdueTasks.map((task) => (
                <li key={task.id}>{task.title}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-medium">Upcoming deadlines</h3>
            <ul className="mt-2 space-y-1 text-sm">
              {report.upcomingDeadlines.map((task) => (
                <li key={task.id}>
                  {task.title} · {formatDay(task.deadline)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
      <p className="text-sm text-[var(--muted)]">{label}</p>
      <p className="text-2xl font-semibold">{value}</p>
    </div>
  );
}

export default function ReportPage() {
  return (
    <Suspense fallback={<p>Loading report…</p>}>
      <ReportBody />
    </Suspense>
  );
}
