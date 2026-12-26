"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import type { NlPreview, Task } from "@/lib/types";

export function CommandBox({
  projectId,
  onApplied,
  onMatches,
}: {
  projectId?: string;
  onApplied?: () => void;
  onMatches?: (tasks: Task[]) => void;
}) {
  const [command, setCommand] = useState("");
  const [preview, setPreview] = useState<NlPreview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function runPreview(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await api<{ preview: NlPreview }>("/api/nl/preview", {
        method: "POST",
        body: JSON.stringify({ command, projectId }),
      });
      setPreview(data.preview);
      if (data.preview.matches) onMatches?.(data.preview.matches);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that command");
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!preview) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/nl/confirm", {
        method: "POST",
        body: JSON.stringify({ preview }),
      });
      setPreview(null);
      setCommand("");
      onApplied?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that change");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
      <h2 className="text-base font-semibold">Plain language</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">
        Try “add pay rent Friday, schedule” or “show overdue work”. You confirm before anything is saved.
      </p>
      <form onSubmit={runPreview} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          value={command}
          onChange={(event) => setCommand(event.target.value)}
          placeholder="Add, find, or move a task"
          className="tap w-full rounded-xl border border-[var(--line)] bg-white px-3"
        />
        <button
          type="submit"
          disabled={busy || !command.trim()}
          className="tap rounded-xl bg-[var(--accent)] px-4 text-[var(--accent-ink)] disabled:opacity-50"
        >
          Preview
        </button>
      </form>
      {preview ? (
        <div className="mt-3 rounded-xl border border-[var(--line)] bg-white p-3">
          <p className="font-medium">{preview.summary}</p>
          {!preview.usedModel ? (
            <p className="mt-1 text-sm text-[var(--muted)]">
              Using the built-in reader until a Grok API key is added for this app.
            </p>
          ) : null}
          {preview.matches ? (
            <ul className="mt-2 space-y-1 text-sm">
              {preview.matches.length === 0 ? <li>No matching tasks.</li> : null}
              {preview.matches.map((task) => (
                <li key={task.id}>
                  {task.title} · {task.projectName}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            {preview.action.type === "find" || preview.action.type === "filter" ? (
              <button type="button" className="tap rounded-xl border border-[var(--line)] px-4" onClick={() => setPreview(null)}>
                Close
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={confirm}
                  className="tap rounded-xl bg-[var(--accent)] px-4 text-[var(--accent-ink)]"
                >
                  Confirm and save
                </button>
                <button type="button" className="tap rounded-xl border border-[var(--line)] px-4" onClick={() => setPreview(null)}>
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>
      ) : null}
      {error ? <p className="mt-2 text-sm text-[var(--warn)]">{error}</p> : null}
    </section>
  );
}
