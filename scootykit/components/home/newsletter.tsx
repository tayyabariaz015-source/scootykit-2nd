"use client";
import { useActionState } from "react";
import { Mail } from "lucide-react";
import { submitKeepingValues } from "@/lib/client/form-submit";
import { subscribeNewsletter } from "@/lib/actions/engagement";
import { Button } from "@/components/ui/button";

export function Newsletter() {
  const [state, action, pending] = useActionState(subscribeNewsletter, null);
  return (
    <section className="container-page py-16" aria-labelledby="newsletter-title">
      <div className="relative overflow-hidden rounded-3xl bg-purple-900 px-6 py-12 text-center shadow-[var(--shadow-lift)] sm:px-12">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-lime-400/20 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-purple-600/35 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto max-w-xl">
          <span className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-white/10 text-lime-400">
            <Mail className="h-5 w-5" />
          </span>
          <h2 id="newsletter-title" className="text-2xl font-extrabold text-surface sm:text-3xl">
            Get new scooty gear arrivals first
          </h2>
          <p className="mt-2 text-[15px] text-purple-100/90">
            Restock alerts, verified accessory launches, and rider tips — no spam, unsubscribe anytime.
          </p>
          {state?.ok ? (
            <p role="status" className="mt-6 rounded-xl border border-lime-400/30 bg-purple-950/60 px-4 py-3 text-sm font-semibold text-lime-400">
              {state.message}
            </p>
          ) : (
            <form action={action} onSubmit={submitKeepingValues(action)} className="mt-6 flex flex-col gap-2.5 sm:flex-row" noValidate>
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>
              <input
                id="newsletter-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                aria-invalid={state && !state.ok ? true : undefined}
                aria-describedby={state && !state.ok ? "newsletter-error" : undefined}
                className="h-12 flex-1 rounded-xl border border-white/20 bg-purple-950/50 px-4 text-[15px] text-surface placeholder:text-purple-200/70 focus:border-lime-400 focus:outline-none focus:ring-4 focus:ring-lime-400/20"
              />
              <Button type="submit" variant="inverse" size="lg" loading={pending} className="h-12">
                Subscribe
              </Button>
            </form>
          )}
          {state && !state.ok && (
            <p id="newsletter-error" role="alert" className="mt-3 text-sm font-medium text-lime-100">
              {state.error}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
