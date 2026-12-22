"use client";
import { useSyncExternalStore } from "react";

/** Whether the browser has a signed-in Supabase session (set by <AccountSync/>). */
let signedIn = false;
const listeners = new Set<() => void>();

export function setSignedIn(value: boolean) {
  if (signedIn === value) return;
  signedIn = value;
  listeners.forEach((l) => l());
}

export function isSignedIn() {
  return signedIn;
}

/**
 * Sign-in and sign-out run as server actions, so the browser's Supabase client never hears about them
 * (no SIGNED_IN / SIGNED_OUT event until the next full page load). The auth forms announce them here
 * so <AccountSync/> can merge or clear the guest cart and wishlist straight away.
 */
type AuthChange = "signed-in" | "signed-out";
const authListeners = new Set<(change: AuthChange) => void>();

export function announceAuthChange(change: AuthChange) {
  authListeners.forEach((l) => l(change));
}

export function onAnnouncedAuthChange(listener: (change: AuthChange) => void) {
  authListeners.add(listener);
  return () => {
    authListeners.delete(listener);
  };
}

export function useSignedIn() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => signedIn,
    () => false,
  );
}
