"use client";
import { Printer } from "lucide-react";

/** Opens the browser's print dialog. Hidden on the printed page itself. */
export function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-10 items-center gap-2 rounded-xl bg-purple-900 px-4 text-sm font-semibold text-white hover:bg-purple-800 print:hidden"
    >
      <Printer className="h-4 w-4" /> {label}
    </button>
  );
}
