"use client";

export function PrintButton({ label = "Print / save as PDF" }: { label?: string }) {
  return (
    <button onClick={() => window.print()} className="btn-ghost no-print">
      {label}
    </button>
  );
}
