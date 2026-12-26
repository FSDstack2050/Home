"use client";

const OPTIONS = [
  { id: "", label: "All" },
  { id: "do", label: "Do" },
  { id: "schedule", label: "Schedule" },
  { id: "delegate", label: "Delegate" },
  { id: "later", label: "Later" },
];

export function PriorityFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by priority">
      {OPTIONS.map((option) => (
        <button
          key={option.id || "all"}
          type="button"
          onClick={() => onChange(option.id)}
          className={`tap rounded-full px-4 text-sm ${
            value === option.id
              ? "bg-[var(--accent)] text-[var(--accent-ink)]"
              : "border border-[var(--line)] bg-[var(--card)]"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
