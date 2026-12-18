"use client";
import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Mail } from "lucide-react";
import { submitKeepingValues } from "@/lib/client/form-submit";
import { subscribeNewsletter } from "@/lib/actions/engagement";
import { Button } from "@/components/ui/button";
import { EmailTyper, SAMPLE_EMAIL } from "@/components/home/email-typer";
import "./newsletter.css";

const MOTION_OK = "(prefers-reduced-motion: no-preference)";
function subscribeMotion(onChange: () => void) {
  const mq = window.matchMedia(MOTION_OK);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export function Newsletter() {
  const [state, action, pending] = useActionState(subscribeNewsletter, null);
  const input = useRef<HTMLInputElement>(null);
  // The scooty-typing "placeholder" is a decorative overlay. Without JavaScript, or with reduced motion,
  // the field keeps a normal static placeholder. It is never the field's value.
  const animated = useSyncExternalStore(subscribeMotion, () => window.matchMedia(MOTION_OK).matches, () => false);
  const [focused, setFocused] = useState(false);
  const [hasValue, setHasValue] = useState(false);

  useEffect(() => {
    if (!animated) return;
    // autofill can fill the field without an input event
    const watch = window.setInterval(() => setHasValue(Boolean(input.current?.value)), 800);
    return () => window.clearInterval(watch);
  }, [animated]);

  const showTyper = animated && !focused && !hasValue;

  return (
    <section className="container-page py-16" aria-labelledby="newsletter-title">
      {/* solid #55428B (bg-purple-900): no gradient, no glow */}
      <div className="relative overflow-hidden rounded-3xl bg-purple-900 px-6 py-12 text-center shadow-[var(--shadow-lift)] sm:px-12">
        <div className="relative mx-auto max-w-xl">
          <span className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-white/10 text-lime-400">
            <Mail className="h-5 w-5" />
          </span>
          <h2 id="newsletter-title" className="text-3xl font-extrabold text-surface sm:text-4xl">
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
            <form action={action} onSubmit={submitKeepingValues(action)} className="relative mt-6 flex flex-col gap-2.5 sm:flex-row" noValidate>
<div aria-hidden="true" className="absolute -left-[9999px] top-0 h-px w-px overflow-hidden">
                <label htmlFor="newsletter-company">Company</label>
                <input id="newsletter-company" name="company" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
              </div>
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>
              <div className="sk-news-field" data-anim={animated}>
                <input
                  ref={input}
                  id="newsletter-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder={SAMPLE_EMAIL}
                  onFocus={() => setFocused(true)}
                  onBlur={(e) => {
                    setFocused(false);
                    setHasValue(Boolean(e.currentTarget.value));
                  }}
                  onInput={(e) => setHasValue(Boolean(e.currentTarget.value))}
                  aria-invalid={state && !state.ok ? true : undefined}
                  aria-describedby={state && !state.ok ? "newsletter-error" : undefined}
                  className="h-12 w-full min-w-0 rounded-xl border border-white/20 bg-purple-950/50 px-4 text-[15px] text-surface placeholder:text-purple-200/70 focus:border-lime-400 focus:outline-none focus:ring-4 focus:ring-lime-400/20"
                />
                {showTyper && <EmailTyper />}
              </div>
              <Button type="submit" variant="inverse" size="lg" loading={pending} className="h-12 sk-news-btn">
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
