"use client";
import { useActionState } from "react";
import { unsubscribeNewsletter } from "@/lib/actions/engagement";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";

export function UnsubscribeForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(unsubscribeNewsletter, null);
  if (state?.ok) return <Alert tone="success" title="Unsubscribed">{state.message}</Alert>;
  return (
    <form action={action} className="space-y-4">
      {state && !state.ok && <Alert tone="danger">{state.error}</Alert>}
      <p>Press the button to stop receiving the ScootyKit newsletter at this address.</p>
      <input type="hidden" name="token" value={token} />
      <Button type="submit" size="lg" loading={pending} disabled={!token}>
        Unsubscribe
      </Button>
    </form>
  );
}
