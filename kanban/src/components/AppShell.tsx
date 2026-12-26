"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/deadlines", label: "Deadlines" },
  { href: "/report", label: "Report" },
  { href: "/shared", label: "Shared" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [name, setName] = useState("Viewer");

  useEffect(() => {
    api<{ name: string }>("/api/me")
      .then((data) => setName(data.name))
      .catch(() => setName("Viewer"));
  }, []);

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--card)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 md:px-6">
          <Link href="/" className="tap flex items-center text-lg font-semibold tracking-tight">
            Kanban
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`tap rounded-full px-4 py-2 text-sm ${
                  pathname === link.href ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--muted)]"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <p className="max-w-[40%] truncate text-sm text-[var(--muted)]">{name}</p>
        </div>
      </header>
      <main className="safe-bottom mx-auto w-full max-w-6xl px-4 py-4 md:px-6 md:py-6">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--line)] bg-[var(--card)] md:hidden">
        <div className="grid grid-cols-4 pb-[env(safe-area-inset-bottom)]">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`tap flex items-center justify-center px-1 py-3 text-sm ${
                pathname === link.href ? "font-semibold text-[var(--accent)]" : "text-[var(--muted)]"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
