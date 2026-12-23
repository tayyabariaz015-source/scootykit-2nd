import Image from "next/image";
import Link from "next/link";
import { ImageOff } from "lucide-react";
import { Price } from "@/components/ui/price";
import { discountPercent, isOnSale, isPriced } from "@/lib/commerce/pricing";
import type { ProductSummary } from "@/types";
import { AddToCartButton } from "./add-to-cart-button";
import { CardActions } from "./card-actions";
import { WishlistButton } from "./wishlist-button";

export function ProductImageFallback({ label }: { label?: string }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-surface to-beige text-muted">
      <ImageOff className="h-8 w-8 text-purple-600/50" aria-hidden="true" />
      {label && <span className="text-xs font-medium">{label}</span>}
    </div>
  );
}

export function ProductCard({ product, priority }: { product: ProductSummary; priority?: boolean }) {
  const href = `/product/${product.slug}`;
  const priced = isPriced(product);
  const soldOut = priced && product.stock <= 0;
  const lowStock = priced && !soldOut && product.stock <= 5;
  return (
    <article data-fly-scope className="sk-si sk-card group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-card transition-[box-shadow,transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-purple-600/35 hover:shadow-[var(--shadow-lift)]">
      <div data-fly-source className="relative aspect-square overflow-hidden bg-surface">
        <Link href={href} tabIndex={-1} aria-hidden="true" className="block h-full w-full">
          {product.image ? (
            <Image
              src={product.image.url}
              alt={product.image.alt || product.name}
              fill
              priority={priority}
              sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            />
          ) : (
            <ProductImageFallback />
          )}
        </Link>
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {isOnSale(product) && (
            <span className="rounded-lg bg-lime-400 px-2 py-1 text-[11px] font-extrabold text-ink shadow-xs">-{discountPercent(product)}%</span>
          )}
          {soldOut && <span className="rounded-lg bg-purple-900 px-2 py-1 text-[11px] font-bold text-surface">Sold out</span>}
        </div>
        {/* z-10: above the title link's full-card click area, otherwise a tap on the heart opens the product. */}
        <WishlistButton productId={product.id} productName={product.name} className="absolute right-3 top-3 z-10" />
        <CardActions product={product} />
      </div>
      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        {product.category && (
          <Link href={`/category/${product.category.slug}`} className="mb-1 line-clamp-1 text-[11px] font-bold uppercase tracking-wider text-purple-800 hover:text-purple-900">
            {product.category.name}
          </Link>
        )}
        <h3 className="line-clamp-2 min-h-[2.6em] text-[15px] font-bold leading-snug text-ink sm:text-base">
          <Link href={href} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
            {product.name}
          </Link>
        </h3>
        <Price price={product.price} salePrice={product.sale_price} size="sm" className="mt-2" />
        <p className={!priced ? "mt-1 text-xs font-medium text-muted" : soldOut ? "mt-1 text-xs font-medium text-red-600" : lowStock ? "mt-1 text-xs font-medium text-amber-700" : "mt-1 text-xs font-medium text-emerald-700"}>
          {!priced ? "Availability to be confirmed" : soldOut ? "Out of stock" : lowStock ? `Only ${product.stock} left` : "In stock"}
        </p>
        <div className="relative z-10 mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
          <AddToCartButton product={product} size="sm" className="w-full" />
          <Link
            href={href}
            className="hidden h-9 items-center justify-center rounded-xl border border-line-strong bg-surface px-3 text-sm font-semibold text-ink transition-colors hover:border-purple-600/40 hover:bg-purple-50 hover:text-purple-900 sm:inline-flex"
          >
            Details
          </Link>
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products, className }: { products: ProductSummary[]; className?: string }) {
  return (
    <div className={className ?? "grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4"}>
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} priority={i < 4} />
      ))}
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-card">
      <div className="skeleton aspect-square rounded-none" />
      <div className="space-y-2.5 p-4">
        <div className="skeleton h-3 w-1/3" />
        <div className="skeleton h-4 w-full" />
        <div className="skeleton h-4 w-2/3" />
        <div className="skeleton mt-3 h-9 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="Loading products">
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}
