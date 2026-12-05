"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, Heart, LayoutGrid, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { CategoryIcon } from "@/components/ui/category-icon";
import { groupCategories } from "@/lib/commerce/category-groups";
import { useCartCount } from "@/lib/client/cart-store";
import { useWishlist } from "@/lib/client/wishlist-store";
import { cn } from "@/lib/utils";

export interface NavCategory {
  name: string;
  slug: string;
  icon: string;
}

const NAV_LINKS = [
  { href: "/shop", label: "Shop All" },
  { href: "/categories", label: "Categories" },
  { href: "/shop?sort=newest", label: "New Arrivals" },
  { href: "/shop?sort=popular", label: "Best Sellers" },
  { href: "/track-order", label: "Track Order" },
  { href: "/faq", label: "Help" },
  { href: "/contact", label: "Contact" },
];

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -right-1 -top-1 grid h-[19px] min-w-[19px] place-items-center rounded-full bg-lime-400 px-1 text-[10px] font-extrabold leading-none text-ink ring-2 ring-card">
      {count > 99 ? "99+" : count}
    </span>
  );
}

function SearchForm({ className, autoFocus }: { className?: string; autoFocus?: boolean }) {
  const router = useRouter();
  const id = useId();
  return (
    <form
      role="search"
      className={cn("relative", className)}
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
        router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
      }}
    >
      <label htmlFor={id} className="sr-only">
        Search products
      </label>
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        id={id}
        name="q"
        type="search"
        autoFocus={autoFocus}
        placeholder="Search helmets, disc locks, GPS trackers, covers…"
        autoComplete="off"
        className="h-11 w-full rounded-full border border-line bg-surface pl-11 pr-24 text-[14.5px] text-ink placeholder:text-muted/80 transition-colors hover:border-purple-600/40 focus:border-purple-600 focus:bg-card focus:outline-none focus:ring-4 focus:ring-purple-600/10"
      />
      <button
        type="submit"
        className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-lime-400 px-4 py-1.5 text-xs font-bold text-ink transition-colors hover:bg-lime-500"
      >
        Search
      </button>
    </form>
  );
}

export function Header({ categories }: { categories: NavCategory[] }) {
  const pathname = usePathname();
  const cartCount = useCartCount();
  const wishlistCount = useWishlist().length;
  const [menuOpen, setMenuOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const megaRef = useRef<HTMLDivElement>(null);
  const megaId = useId();
  const groups = useMemo(() => groupCategories(categories), [categories]);

  // Close menus on navigation
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMenuOpen(false);
    setMegaOpen(false);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMegaOpen(false);
        setMenuOpen(false);
      }
    }
    function onClick(e: MouseEvent) {
      if (megaRef.current && !megaRef.current.contains(e.target as Node)) setMegaOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const iconBtn = "relative grid h-10 w-10 place-items-center rounded-xl text-ink transition-colors hover:bg-surface hover:text-purple-900";

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-line bg-card/95 backdrop-blur-md supports-[backdrop-filter]:bg-card/85">
        <div className="container-page">
          <div className="flex h-16 items-center gap-1.5 sm:gap-3 lg:h-[74px] lg:gap-7">
            <button className={cn(iconBtn, "-ml-2 lg:hidden")} onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen}>
              <Menu className="h-5.5 w-5.5" />
            </button>
            <Logo className="shrink-0" />
            <SearchForm className="hidden max-w-xl flex-1 md:block" />
            <nav aria-label="Account" className="ml-auto flex items-center gap-0.5 sm:gap-1.5">
              <Link
                href="/track-order"
                className="hidden h-10 items-center rounded-xl px-3 text-xs font-semibold text-muted transition-colors hover:bg-surface hover:text-purple-900 xl:inline-flex"
              >
                Track Order
              </Link>
              <Link href="/account" className={cn(iconBtn, "hidden w-9 min-[360px]:grid sm:w-10")} aria-label="Account">
                <User className="h-5.5 w-5.5" />
              </Link>
              <Link href="/wishlist" className={cn(iconBtn, "w-9 sm:w-10")} aria-label={`Wishlist (${wishlistCount} items)`}>
                <Heart className="h-5.5 w-5.5" />
                <CountBadge count={wishlistCount} />
              </Link>
              <Link
                href="/cart"
                className="relative inline-flex h-10 items-center gap-2 rounded-xl bg-purple-900 px-2.5 text-surface transition-colors hover:bg-purple-800 sm:px-3.5"
                aria-label={`Cart (${cartCount} items)`}
              >
                <ShoppingBag className="h-4.5 w-4.5 text-lime-400" />
                <span className="hidden text-xs font-bold sm:inline">Cart</span>
                <CountBadge count={cartCount} />
              </Link>
            </nav>
          </div>
          <div className="pb-3 md:hidden">
            <SearchForm />
          </div>

          {/* Desktop category navigation */}
          <div className="hidden h-12 items-center gap-1.5 border-t border-line/70 lg:flex">
            <div ref={megaRef} className="relative">
              <button
                onClick={() => setMegaOpen((o) => !o)}
                aria-expanded={megaOpen}
                aria-controls={megaId}
                className={cn(
                  "flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors",
                  megaOpen ? "bg-purple-900 text-lime-400" : "bg-surface text-ink hover:bg-purple-50 hover:text-purple-900",
                )}
              >
                <LayoutGrid className="h-4 w-4" />
                All Categories
                <ChevronDown className={cn("h-4 w-4 transition-transform", megaOpen && "rotate-180")} />
              </button>
              {megaOpen && (
                <div
                  id={megaId}
                  className="absolute left-0 top-[calc(100%+10px)] max-h-[75vh] w-[min(92vw,1060px)] animate-fade-up overflow-y-auto rounded-2xl border border-line bg-card p-6 shadow-[var(--shadow-lift)]"
                >
                  <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                    {groups.map((g) => (
                      <div key={g.id} className="rounded-xl border border-line/80 bg-surface/65 p-3.5">
                        <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-purple-900">{g.title}</p>
                        <div className="grid gap-0.5">
                          {g.items.map((c) => (
                            <Link
                              key={c.slug}
                              href={`/category/${c.slug}`}
                              onClick={() => setMegaOpen(false)}
                              className="group flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13.5px] font-medium text-ink transition-colors hover:bg-purple-50 hover:text-purple-900"
                            >
                              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-card text-purple-800 ring-1 ring-line transition-colors group-hover:bg-lime-400 group-hover:text-ink group-hover:ring-lime-500/40">
                                <CategoryIcon name={c.icon} className="h-3.5 w-3.5" />
                              </span>
                              <span className="truncate">{c.name}</span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-sm">
                    <span className="text-muted">{categories.length} scooty &amp; rider categories</span>
                    <Link href="/categories" onClick={() => setMegaOpen(false)} className="font-semibold text-purple-900 hover:underline">
                      Browse all categories →
                    </Link>
                  </div>
                </div>
              )}
            </div>
            <nav aria-label="Main" className="flex items-center gap-0.5">
              {NAV_LINKS.map((l) => {
                const active = l.href === "/shop" ? pathname === "/shop" : pathname === l.href;
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors hover:bg-surface hover:text-purple-900",
                      active ? "bg-purple-50 font-semibold text-purple-900" : "text-ink-soft",
                    )}
                  >
                    {l.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      {/* Mobile drawer: outside the header, whose backdrop blur would otherwise trap this fixed panel inside it. */}
      {menuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-purple-950/55 backdrop-blur-[2px]" onClick={() => setMenuOpen(false)} aria-label="Close menu" />
          <div className="absolute inset-y-0 left-0 flex w-[88%] max-w-sm flex-col bg-card shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-line px-4">
              <Logo />
              <button className={iconBtn} onClick={() => setMenuOpen(false)} aria-label="Close menu">
                <X className="h-5.5 w-5.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-4">
              <nav aria-label="Mobile main" className="grid gap-0.5">
                {NAV_LINKS.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={() => setMenuOpen(false)}
                    className="rounded-xl px-3 py-2.5 text-[15px] font-semibold text-ink hover:bg-surface hover:text-purple-900"
                  >
                    {l.label}
                  </Link>
                ))}
              </nav>
              <div className="mt-6 space-y-5 px-1">
                {groups.map((g) => (
                  <div key={g.id}>
                    <p className="mb-1.5 px-2 text-[11px] font-bold uppercase tracking-[0.14em] text-purple-900">{g.title}</p>
                    <nav aria-label={g.title} className="grid gap-0.5">
                      {g.items.map((c) => (
                        <Link
                          key={c.slug}
                          href={`/category/${c.slug}`}
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-3 rounded-xl px-2.5 py-2 text-[14.5px] text-ink hover:bg-surface"
                        >
                          <CategoryIcon name={c.icon} className="h-4 w-4 text-purple-600" />
                          {c.name}
                        </Link>
                      ))}
                    </nav>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-line bg-surface p-4">
              <Link href="/account" onClick={() => setMenuOpen(false)} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-line-strong bg-card text-sm font-semibold text-ink">
                <User className="h-4 w-4" /> Account
              </Link>
              <Link href="/cart" onClick={() => setMenuOpen(false)} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-lime-400 text-sm font-bold text-ink">
                <ShoppingBag className="h-4 w-4" /> Cart ({cartCount})
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
