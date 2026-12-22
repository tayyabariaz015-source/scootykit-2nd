import type { Metadata } from "next";
import { ContentPage } from "@/components/content/content-page";
import { UnsubscribeForm } from "@/components/content/unsubscribe-form";
import { firstParam } from "@/lib/utils";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false } };

// The link in each newsletter opens this page; nothing changes until the visitor presses the button,
// so mail scanners that open links can't unsubscribe anyone by accident.
export default async function UnsubscribePage({ searchParams }: PageProps<"/newsletter/unsubscribe">) {
  const token = firstParam((await searchParams).token) ?? "";
  return (
    <ContentPage title="Unsubscribe">
      <UnsubscribeForm token={token} />
    </ContentPage>
  );
}
