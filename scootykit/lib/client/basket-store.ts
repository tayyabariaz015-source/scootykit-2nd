"use client";
import { useSyncExternalStore } from "react";

/**
 * In-memory state of the floating basket: items still "in the air" (the badge counts them only once they land),
 * a counter that makes the basket bounce, and the latest screen-reader message.
 */
interface BasketState {
  inFlight: number;
  landed: number;
  message: string;
}

let state: BasketState = { inFlight: 0, landed: 0, message: "" };
const SERVER: BasketState = state;
const listeners = new Set<() => void>();
const emit = (next: Partial<BasketState>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

export function startFlight(quantity: number) {
  emit({ inFlight: state.inFlight + quantity });
}

/** The image reached the basket: count the items and bounce. */
export function endFlight(quantity: number) {
  emit({ inFlight: Math.max(state.inFlight - quantity, 0), landed: state.landed + 1 });
}

export function announce(message: string) {
  // A trailing non-breaking space makes a repeated message still count as a change for screen readers.
  emit({ message: state.message === message ? `${message}\u00a0` : message });
}

/** The current state, outside React (tests, debugging). */
export const basketSnapshot = (): BasketState => state;

export function useBasket(): BasketState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => SERVER,
  );
}
