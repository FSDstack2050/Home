export function todayIso(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function addDaysIso(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string): number {
  const from = Date.parse(`${fromIso}T00:00:00.000Z`);
  const to = Date.parse(`${toIso}T00:00:00.000Z`);
  return Math.round((to - from) / 86_400_000);
}

export function isOverdue(deadline: string | null, columnSlug: string, today = todayIso()): boolean {
  return Boolean(deadline && columnSlug !== "done" && deadline < today);
}

export function asDateString(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = String(value);
  return text.slice(0, 10);
}

export function asIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value ?? "");
}

export function formatDay(iso: string | null): string {
  if (!iso) return "No deadline";
  const date = new Date(`${iso}T00:00:00.000Z`);
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export function parseLooseDate(text: string, today = todayIso()): string | null {
  const raw = text.trim().toLowerCase();
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  if (raw === "today") return today;
  if (raw === "tomorrow") return addDaysIso(today, 1);
  const weekday = WEEKDAYS.findIndex((day) => raw === day || raw === `next ${day}`);
  if (weekday >= 0) {
    const current = new Date(`${today}T00:00:00.000Z`).getUTCDay();
    let delta = (weekday - current + 7) % 7;
    if (delta === 0 || raw.startsWith("next ")) delta += 7;
    return addDaysIso(today, delta);
  }
  return null;
}
