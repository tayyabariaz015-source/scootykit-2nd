"use client";
import { useActionState, useState } from "react";
import { saveSeoSettings } from "@/lib/actions/admin/store";
import { SEO_DEFAULTS, SEO_LIMITS } from "@/lib/seo";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import type { ActionResult } from "@/types";
import { FormMessage } from "./ui";

function Count({ value, max }: { value: string; max: number }) {
  return (
    <span className={value.length > max ? "font-semibold text-red-600" : "text-muted"}>
      {value.length}/{max}
    </span>
  );
}

/** Store-wide search title, description and share image, with a search-result preview. */
export function SeoForm({ initial, siteUrl, disabled }: { initial: { seo_title: string | null; seo_description: string | null; seo_image_url: string | null }; siteUrl: string; disabled?: boolean }) {
  const [state, formAction, pending] = useActionState<ActionResult | null, FormData>(saveSeoSettings, null);
  const [title, setTitle] = useState(initial.seo_title ?? "");
  const [description, setDescription] = useState(initial.seo_description ?? "");
  const [image, setImage] = useState(initial.seo_image_url ?? "");
  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k]?.[0] : undefined);
  const host = siteUrl.replace(/^https?:\/\//, "");

  return (
    <form action={formAction} noValidate className="grid gap-4" data-testid="seo-form">
      <FormMessage state={state} />
      <Field label="Search title" htmlFor="seo_title" error={err("seo_title")} hint={<>Shown as the home page title in Google. Leave empty for the built-in title. <Count value={title} max={SEO_LIMITS.title} /></>}>
        <Input id="seo_title" name="seo_title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={SEO_LIMITS.title} placeholder={SEO_DEFAULTS.title} disabled={disabled} />
      </Field>
      <Field label="Search description" htmlFor="seo_description" error={err("seo_description")} hint={<>Used on pages without their own description. <Count value={description} max={SEO_LIMITS.description} /></>}>
        <Textarea id="seo_description" name="seo_description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={SEO_LIMITS.description} placeholder={SEO_DEFAULTS.description} disabled={disabled} />
      </Field>
      <Field label="Share image (optional)" htmlFor="seo_image_url" error={err("seo_image_url")} hint="Shown when a page is shared on WhatsApp or Facebook. Use an image you own: an https:// address or a site path such as /brand/share.png. Empty = the ScootyKit logo card.">
        <Input id="seo_image_url" name="seo_image_url" value={image} onChange={(e) => setImage(e.target.value)} maxLength={SEO_LIMITS.imageUrl} placeholder="/brand/share.png" disabled={disabled} />
      </Field>

      <div className="rounded-xl border border-line bg-surface p-4" aria-label="Search result preview">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Preview in search results</p>
        <p className="truncate text-xs text-muted">{host}</p>
        <p className="truncate text-lg font-semibold text-purple-900">{title.trim() || SEO_DEFAULTS.title}</p>
        <p className="line-clamp-2 text-sm text-ink/80">{description.trim() || SEO_DEFAULTS.description}</p>
      </div>

      <div>
        <Button type="submit" loading={pending} disabled={disabled}>
          Save search settings
        </Button>
      </div>
    </form>
  );
}
