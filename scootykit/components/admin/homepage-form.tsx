"use client";
import { useActionState } from "react";
import { submitKeepingValues } from "@/lib/client/form-submit";
import { saveHomepage } from "@/lib/actions/admin/store";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import type { ActionResult, HomepageConfig } from "@/types";
import { FormMessage, Panel } from "./ui";

type Option = { slug: string; name: string; status?: string };
interface Defaults {
  essentials: { slug: string; need: string; blurb: string }[];
  showcase: { slug: string; benefit: string }[];
  gps: string;
  helmet: string;
}

function ProductPicker({ name, options, selected, max }: { name: string; options: Option[]; selected: string[]; max: number }) {
  return (
    <fieldset>
      <ul className="grid max-h-72 gap-1.5 overflow-y-auto rounded-xl border border-line p-3 sm:grid-cols-2">
        {options.map((p) => (
          <li key={p.slug}>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name={name} value={p.slug} defaultChecked={selected.includes(p.slug)} className="h-4 w-4 accent-purple-700" />
              <span className="line-clamp-1">{p.name}</span>
              {p.status !== "active" && <span className="rounded bg-surface px-1.5 text-[11px] text-muted">{p.status}</span>}
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-xs text-muted">Up to {max}, shown first in this order of the list. Only active products appear on the site.</p>
    </fieldset>
  );
}

export function HomepageForm({ config, categories, products, defaults }: { config: HomepageConfig; categories: Option[]; products: Option[]; defaults: Defaults }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(saveHomepage, null);
  const ess = config.essentials ?? defaults.essentials;
  const show = config.showcase ?? defaults.showcase;
  const catSelect = (name: string, value: string) => (
    <Select id={name} name={name} defaultValue={value}>
      {categories.map((c) => (
        <option key={c.slug} value={c.slug}>
          {c.name}
        </option>
      ))}
    </Select>
  );
  const productSelect = (name: string, value: string) => (
    <Select id={name} name={name} defaultValue={value}>
      {products.map((p) => (
        <option key={p.slug} value={p.slug}>
          {p.name}
          {p.status !== "active" ? ` (${p.status})` : ""}
        </option>
      ))}
    </Select>
  );

  return (
    <form action={action} onSubmit={submitKeepingValues(action)} className="max-w-5xl space-y-6">
      <FormMessage state={state} />
      <p className="text-sm text-muted">
        Layouts, colours and animations stay as designed: only the choices below change. A card keeps its studio cut-out
        while it shows its original category or product; another choice uses that category&apos;s photo or icon, or the
        product&apos;s own photos.
      </p>

      <Panel title="Rider Essentials (4 cards)">
        <div className="grid gap-4 md:grid-cols-2">
          {ess.map((slot, i) => (
            <div key={i} className="grid gap-3 rounded-xl border border-line p-3">
              <Field label={`Card ${i + 1}: category`} htmlFor={`ess_slug_${i}`}>
                {catSelect(`ess_slug_${i}`, slot.slug)}
              </Field>
              <div className="grid grid-cols-[1fr_2fr] gap-2">
                <Field label="Label" htmlFor={`ess_need_${i}`}>
                  <Input id={`ess_need_${i}`} name={`ess_need_${i}`} maxLength={24} defaultValue={slot.need ?? ""} />
                </Field>
                <Field label="Line" htmlFor={`ess_blurb_${i}`}>
                  <Input id={`ess_blurb_${i}`} name={`ess_blurb_${i}`} maxLength={60} defaultValue={slot.blurb ?? ""} />
                </Field>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Categories for Every Rider (6 cards)">
        <div className="grid gap-4 md:grid-cols-2">
          {show.map((slot, i) => (
            <div key={i} className="grid gap-3 rounded-xl border border-line p-3">
              <Field label={`Card ${i + 1}: category`} htmlFor={`show_slug_${i}`}>
                {catSelect(`show_slug_${i}`, slot.slug)}
              </Field>
              <Field label="Benefit line" htmlFor={`show_benefit_${i}`}>
                <Input id={`show_benefit_${i}`} name={`show_benefit_${i}`} maxLength={90} defaultValue={slot.benefit ?? ""} />
              </Field>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Spotlights">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="GPS Tracker spotlight" htmlFor="gps_slug">
            {productSelect("gps_slug", config.gps_spotlight_slug ?? defaults.gps)}
          </Field>
          <Field label="Helmet spotlight" htmlFor="helmet_slug">
            {productSelect("helmet_slug", config.helmet_spotlight_slug ?? defaults.helmet)}
          </Field>
        </div>
      </Panel>

      <Panel title="Featured products (pinned first)">
        <ProductPicker name="featured_slugs" options={products} selected={config.featured_slugs ?? []} max={8} />
        <p className="mt-2 text-xs text-muted">The rest of the rail shows products marked &ldquo;Feature on homepage&rdquo;.</p>
      </Panel>

      <Panel title="New arrivals (pinned first)">
        <ProductPicker name="new_arrival_slugs" options={products} selected={config.new_arrival_slugs ?? []} max={8} />
        <p className="mt-2 text-xs text-muted">The rest of the rail shows the most recently published products.</p>
      </Panel>

      <div className="sticky bottom-4 z-10 flex gap-3">
        <Button type="submit" size="lg" loading={pending} className="shadow-lg">
          Save homepage
        </Button>
        {/* Not name="reset": a control with that name hides form.reset(), which React calls after an action. */}
        <Button type="submit" name="intent" value="reset" size="lg" variant="outline" className="bg-card shadow-lg">
          Reset to approved defaults
        </Button>
      </div>
    </form>
  );
}
