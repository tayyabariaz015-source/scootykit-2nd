"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { getQuickViewProduct, type QuickViewProduct } from "@/lib/actions/quick-view";
import { isPriced } from "@/lib/commerce/pricing";
import { Price } from "@/components/ui/price";
import type { ProductSummary } from "@/types";
import { ProductGallery } from "./product-gallery";
import { PurchasePanel } from "./purchase-panel";
import "./quick-view.css";

/**
 * Quick view of a product card in a modal dialog: images, name, price, short description, options, quantity and
 * Add to cart. It opens at once with the card's data, then loads all images and fresh stock in the background.
 */
export function QuickView({ product, onClose }: { product: ProductSummary; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [full, setFull] = useState<QuickViewProduct | null>(null);
  const shown: ProductSummary = full ?? product;
  const images = full?.images ?? (product.image ? [product.image] : []);
  const href = `/product/${product.slug}`;
  const priced = isPriced(shown);
  const soldOut = priced && shown.stock <= 0 && !(shown.variants ?? []).some((v) => v.stock > 0);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // Keep the page behind still while the dialog is open (unmounting removes the dialog with it).
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    getQuickViewProduct(product.slug)
      .then((p) => alive && p && setFull(p))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [product.slug]);

  return (
    <dialog
      ref={ref}
      className="sk-qv"
      aria-labelledby={`qv-${product.id}`}
      onClose={onClose}
      onClick={(e) => {
        // A click on the dimmed backdrop lands on the dialog element itself.
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      <div data-fly-scope className="sk-qv-body">
        <button type="button" className="sk-qv-close" aria-label="Close quick view" onClick={() => ref.current?.close()}>
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <ProductGallery key={images.length} images={images} name={shown.name} sizes="(min-width: 768px) 420px, 90vw" priority={false} />
        </div>
        <div className="flex min-w-0 flex-col">
          {shown.category && <p className="text-[11px] font-bold uppercase tracking-wider text-purple-800">{shown.category.name}</p>}
          <h2 id={`qv-${product.id}`} className="mt-1.5 pr-10 text-2xl font-extrabold leading-tight text-ink sm:text-[1.7rem]">
            {shown.name}
          </h2>
          <Price price={shown.price} salePrice={shown.sale_price} size="lg" showBadge className="mt-3" />
          <p className={!priced ? "mt-1.5 text-sm font-medium text-muted" : soldOut ? "mt-1.5 text-sm font-medium text-red-600" : "mt-1.5 text-sm font-medium text-emerald-700"}>
            {!priced ? "Availability to be confirmed" : soldOut ? "Out of stock" : "In stock"}
          </p>
          {shown.short_description && <p className="mt-4 text-[15px] leading-7 text-ink-soft">{shown.short_description}</p>}
          <div className="mt-5">
            {/* Re-mounted when fresh data arrives so the pre-selected option matches the latest stock. */}
            <PurchasePanel key={full ? "fresh" : "card"} product={shown} quick />
          </div>
          <Link
            href={href}
            onClick={() => ref.current?.close()}
            className="mt-5 inline-flex items-center gap-1.5 self-start text-sm font-bold text-purple-900 underline-offset-4 hover:underline"
          >
            View full details
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </dialog>
  );
}
