import Link from "next/link";
import type { StoreSettings } from "@/types";

export function AnnouncementBar({ settings }: { settings: StoreSettings }) {
  if (!settings.announcement_active || !settings.announcement_text) return null;
  const text = <span className="font-medium text-surface">{settings.announcement_text}</span>;
  return (
    <div className="bg-purple-950 text-surface">
      <div className="container-page flex min-h-9 items-center justify-center gap-2 py-2 text-center text-[13px]">
        <span className="hidden h-1.5 w-1.5 rounded-full bg-lime-400 sm:inline-block" aria-hidden="true" />
        {settings.announcement_link ? (
          <Link href={settings.announcement_link} className="underline-offset-4 hover:underline">
            {text} <span aria-hidden="true" className="font-bold text-lime-400">→</span>
          </Link>
        ) : (
          text
        )}
      </div>
    </div>
  );
}
