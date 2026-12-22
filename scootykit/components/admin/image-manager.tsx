"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Globe, ImagePlus, Lock, Trash2 } from "lucide-react";
import { deleteProductImage, publishReviewedImage, updateProductImages, uploadProductImages } from "@/lib/actions/admin/products";
import { toast } from "@/lib/client/toast-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Badge } from "@/components/ui/misc";
import type { AdminImage } from "@/lib/data/admin";
import type { ActionResult, ImageRights } from "@/types";
import { FormMessage, Panel } from "./ui";

const RIGHTS_LABEL: Record<ImageRights, string> = { unreviewed: "Rights not reviewed", owned: "Own photo", licensed: "Licensed" };
const toItem = (i: AdminImage) => ({ id: i.id, url: i.url, alt: i.alt, preview: i.preview, bucket: i.bucket, rights: i.rights_status });

export function ImageManager({ productId, images }: { productId: string; images: AdminImage[] }) {
  const router = useRouter();
  const upload = uploadProductImages.bind(null, productId);
  const [state, formAction, uploading] = useActionState<ActionResult | null, FormData>(upload, null);
  const [items, setItems] = useState(images.map(toItem));
  const [destination, setDestination] = useState<"review" | "public">("review");
  const [publishAs, setPublishAs] = useState<Record<string, "owned" | "licensed" | "">>({});
  const [syncedFrom, setSyncedFrom] = useState(images);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  // Re-sync local list after the server returns new images.
  if (images !== syncedFrom) {
    setSyncedFrom(images);
    setItems(images.map(toItem));
  }

  useEffect(() => {
    if (state?.ok && fileRef.current) fileRef.current.value = "";
  }, [state]);

  const dirty = JSON.stringify(items.map((i) => [i.id, i.alt])) !== JSON.stringify(images.map((i) => [i.id, i.alt]));
  const move = (i: number, d: number) =>
    setItems((xs) => {
      const next = [...xs];
      const j = i + d;
      if (j < 0 || j >= next.length) return xs;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <Panel title={`Images (${items.length}/12)`}>
      {items.length === 0 && <p className="mb-4 text-sm text-muted">No images yet. The first image is used as the main product image.</p>}
      <p className="mb-4 text-xs text-muted">
        <Lock className="mr-1 inline h-3.5 w-3.5" />
        Review storage is private: customers never see those files. Only photos you own or hold a written licence for go to public storage, and only
        those appear in the store. A product can be published once it has one.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((img, i) => (
          <li key={img.id} className="overflow-hidden rounded-xl border border-line">
            <div className="relative aspect-square bg-surface">
              {img.bucket === "review-images" ? (
                img.preview ? (
                  // Short-lived signed link to the private file: not passed through the image optimiser.
                  <Image src={img.preview} alt={img.alt} fill sizes="240px" className="object-cover" unoptimized />
                ) : (
                  <span className="grid h-full place-items-center text-xs text-muted">Preview unavailable</span>
                )
              ) : (
                <Image src={img.url} alt={img.alt} fill sizes="240px" className="object-cover" />
              )}
              {i === 0 && <span className="absolute left-2 top-2 rounded-md bg-purple-900 px-2 py-0.5 text-[11px] font-bold text-white">Main</span>}
              <span className="absolute bottom-2 left-2 flex gap-1">
                <Badge tone={img.bucket === "review-images" ? "neutral" : "success"}>{img.bucket === "review-images" ? "Review (private)" : "Public"}</Badge>
                <Badge tone={img.rights === "unreviewed" ? "warning" : "success"}>{RIGHTS_LABEL[img.rights]}</Badge>
              </span>
            </div>
            <div className="space-y-2 p-2.5">
              <Input aria-label="Alt text" placeholder="Alt text" value={img.alt} onChange={(e) => setItems((xs) => xs.map((x) => (x.id === img.id ? { ...x, alt: e.target.value } : x)))} className="h-9 text-sm" />
              <div className="flex flex-wrap items-center gap-1">
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move earlier">
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Move later">
                  <ArrowDown className="h-4 w-4" />
                </Button>
                {img.bucket === "review-images" && (
                  <>
                    <label className="sr-only" htmlFor={`rights-${img.id}`}>
                      Photo rights
                    </label>
                    <select
                      id={`rights-${img.id}`}
                      value={publishAs[img.id] ?? ""}
                      onChange={(e) => setPublishAs((m) => ({ ...m, [img.id]: e.target.value as "owned" | "licensed" | "" }))}
                      className="h-8 rounded-lg border border-line bg-card px-1.5 text-xs"
                    >
                      <option value="">Rights…</option>
                      <option value="owned">Own photo</option>
                      <option value="licensed">Licensed</option>
                    </select>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-2"
                      disabled={!publishAs[img.id]}
                      onClick={() => {
                        const rights = publishAs[img.id];
                        if (!rights) return;
                        const what = rights === "owned" ? "ScootyKit took or owns this photo" : "ScootyKit holds a written licence for this photo";
                        if (!confirm(`Confirm: ${what}, and it shows the product accurately. It will become visible to customers.`)) return;
                        start(async () => {
                          const res = await publishReviewedImage(img.id, rights, true);
                          toast(res.ok ? { title: res.message ?? "Moved" } : { title: res.error, tone: "error" });
                          router.refresh();
                        });
                      }}
                    >
                      <Globe className="h-3.5 w-3.5" /> Make public
                    </Button>
                  </>
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  className="ml-auto h-8 w-8 text-red-600 hover:bg-red-50"
                  aria-label="Delete image"
                  onClick={() => {
                    if (!confirm("Delete this image?")) return;
                    start(async () => {
                      const res = await deleteProductImage(img.id);
                      if (!res.ok) toast({ title: res.error, tone: "error" });
                      router.refresh();
                    });
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {dirty && (
        <Button
          className="mt-4"
          variant="secondary"
          loading={pending}
          onClick={() =>
            start(async () => {
              const res = await updateProductImages(productId, items.map(({ id, alt }) => ({ id, alt })));
              toast(res.ok ? { title: "Image order & alt text saved" } : { title: res.error, tone: "error" });
              router.refresh();
            })
          }
        >
          Save order &amp; alt text
        </Button>
      )}
      <form action={formAction} className="mt-5 space-y-3 rounded-xl border border-dashed border-line bg-surface/60 p-4">
        <label htmlFor="images" className="flex items-center gap-2 text-sm font-semibold">
          <ImagePlus className="h-4.5 w-4.5 text-purple-600" /> Upload images
        </label>
        <input ref={fileRef} id="images" name="images" type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-purple-900 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white" />
        <fieldset className="space-y-1.5 text-sm">
          <legend className="mb-1 font-semibold">Store in</legend>
          <label className="flex items-start gap-2">
            <input type="radio" name="destination" value="review" checked={destination === "review"} onChange={() => setDestination("review")} className="mt-1 accent-purple-900" />
            <span>Review storage (private) — renders, supplier photos, anything whose rights aren&apos;t confirmed</span>
          </label>
          <label className="flex items-start gap-2">
            <input type="radio" name="destination" value="public" checked={destination === "public"} onChange={() => setDestination("public")} className="mt-1 accent-purple-900" />
            <span>Public storage — shown in the store</span>
          </label>
        </fieldset>
        {destination === "public" ? (
          <fieldset className="space-y-1.5 text-sm">
            <legend className="mb-1 font-semibold">Photo rights</legend>
            <label className="flex items-center gap-2">
              <input type="radio" name="rights_status" value="owned" defaultChecked className="accent-purple-900" /> We took these photos / own them
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="rights_status" value="licensed" className="accent-purple-900" /> We hold a written licence for them
            </label>
          </fieldset>
        ) : (
          <input type="hidden" name="rights_status" value="unreviewed" />
        )}
        <p className="text-xs text-muted">JPG, PNG, WebP or AVIF · max 5 MB each · converted to WebP automatically · square images (1:1) look best.</p>
        <Button type="submit" size="sm" loading={uploading}>
          Upload
        </Button>
        <FormMessage state={state} />
      </form>
    </Panel>
  );
}
