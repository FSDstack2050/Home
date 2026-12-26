"use client";

export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/40 p-0 md:items-center md:p-6">
      <div className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-[var(--card)] p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl md:max-w-lg md:rounded-3xl md:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="tap rounded-full border border-[var(--line)] px-4">
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
