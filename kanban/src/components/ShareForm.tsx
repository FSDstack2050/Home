"use client";

import { useState } from "react";
import type { Grant } from "@/lib/types";
import { Sheet } from "./Sheet";

export function ShareForm({
  title,
  grants,
  onClose,
  onShare,
  onRevoke,
}: {
  title: string;
  grants: Grant[];
  onClose: () => void;
  onShare: (email: string, role: "view" | "edit") => Promise<Grant[]>;
  onRevoke: (grantId: string) => Promise<Grant[]>;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"view" | "edit">("view");
  const [list, setList] = useState(grants);
  const [error, setError] = useState("");

  return (
    <Sheet title={title} onClose={onClose}>
      <form
        className="grid gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          setError("");
          try {
            setList(await onShare(email, role));
            setEmail("");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not share");
          }
        }}
      >
        <label className="grid gap-1 text-sm">
          Email
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="tap rounded-xl border border-[var(--line)] bg-white px-3"
            required
          />
        </label>
        <label className="grid gap-1 text-sm">
          Access
          <select
            value={role}
            onChange={(event) => setRole(event.target.value as "view" | "edit")}
            className="tap rounded-xl border border-[var(--line)] bg-white px-3"
          >
            <option value="view">View</option>
            <option value="edit">Edit</option>
          </select>
        </label>
        <p className="text-sm text-[var(--muted)]">
          Invite them onto the Grok Build team by email first. After they can open this private app, share the project or task with view or edit. Access starts when they open the app.
        </p>
        <button type="submit" className="tap rounded-xl bg-[var(--accent)] px-4 text-[var(--accent-ink)]">
          Share
        </button>
      </form>
      {error ? <p className="mt-2 text-sm text-[var(--warn)]">{error}</p> : null}
      <ul className="mt-4 space-y-2">
        {list.map((grant) => (
          <li key={grant.id} className="flex flex-col gap-2 rounded-xl border border-[var(--line)] p-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm">
              {grant.name || grant.email} · {grant.role}
            </span>
            <button
              type="button"
              className="tap rounded-xl border border-[var(--line)] px-3 text-sm"
              onClick={async () => setList(await onRevoke(grant.id))}
            >
              Revoke
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
