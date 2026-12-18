"use client";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import { getCartProducts, loadServerCart, saveServerCart } from "@/lib/actions/cart";
import { syncWishlist } from "@/lib/actions/wishlist";
import { cartStore, freshItems, lineKey, type CartLine } from "@/lib/client/cart-store";
import { wishlistStore } from "@/lib/client/wishlist-store";
import { onAnnouncedAuthChange, setSignedIn } from "@/lib/client/session";
import { clampQuantity } from "@/lib/commerce/pricing";

/**
 * Keeps the guest (localStorage) cart & wishlist in sync with the signed-in
 * user's server-side cart & wishlist. Renders nothing.
 */
export function AccountSync() {
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    let active = false;
    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    let suppressSave = false;

    /** Returns false when the server says nobody is signed in. */
    async function mergeOnSignIn(): Promise<boolean> {
      const serverLines = await loadServerCart();
      if (serverLines === null) return false;
      const local = cartStore.get();
      const qty = new Map<string, number>();
      const refs = new Map<string, { productId: string; variantId: string | null }>();
      for (const l of [...serverLines, ...local]) {
        const ref = { productId: l.productId, variantId: l.variantId ?? null };
        refs.set(lineKey(ref), ref);
        qty.set(lineKey(ref), Math.max(qty.get(lineKey(ref)) ?? 0, l.quantity));
      }
      const products = await getCartProducts([...new Set([...refs.values()].map((r) => r.productId))]);
      const merged: CartLine[] = freshItems([...refs.values()], products)
        .map((f) => ({ ...f, quantity: clampQuantity(qty.get(lineKey(f)) ?? 1, f.stock) }))
        .filter((l) => l.quantity > 0);
      suppressSave = true;
      cartStore.set(merged);
      suppressSave = false;
      await saveServerCart(merged.map((l) => ({ productId: l.productId, variantId: l.variantId, quantity: l.quantity })));

      const ids = await syncWishlist(wishlistStore.get());
      if (ids) wishlistStore.set(ids);
      return true;
    }

    function startSession(confirmWithServer = false) {
      if (active) return;
      active = true;
      setSignedIn(true);
      // Defer: Supabase recommends not awaiting other calls inside its auth callback.
      setTimeout(() => {
        mergeOnSignIn()
          .then((signedIn) => {
            if (!signedIn && confirmWithServer) {
              active = false;
              setSignedIn(false);
            }
          })
          .catch(() => undefined);
      }, 0);
    }

    function endSession() {
      active = false;
      clearTimeout(saveTimer);
      setSignedIn(false);
      cartStore.set([]);
      wishlistStore.set([]);
    }

    const unsubscribeCart = cartStore.subscribe(() => {
      if (!active || suppressSave) return;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        saveServerCart(cartStore.get().map((l) => ({ productId: l.productId, variantId: l.variantId, quantity: l.quantity }))).catch(() => undefined);
      }, 800);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user && (event === "INITIAL_SESSION" || event === "SIGNED_IN")) {
        startSession();
      } else if (event === "SIGNED_OUT" && active) {
        endSession();
      }
    });
    const offAnnounced = onAnnouncedAuthChange((change) => {
      if (change === "signed-in") startSession(true);
      else if (active) endSession();
    });

    return () => {
      clearTimeout(saveTimer);
      unsubscribeCart();
      offAnnounced();
      sub.subscription.unsubscribe();
    };
  }, []);

  return null;
}
