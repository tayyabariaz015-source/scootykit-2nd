"use client";
import { createContext, useContext, type ReactNode } from "react";

// Mirrors Admin → Settings → "Accept customer orders". Closed unless the store layout says otherwise,
// so nothing can offer ordering by accident. The database refuses orders while it is off.
const OrderingContext = createContext(false);

export function OrderingProvider({ open, children }: { open: boolean; children: ReactNode }) {
  return <OrderingContext.Provider value={open}>{children}</OrderingContext.Provider>;
}

export const useOrderingOpen = () => useContext(OrderingContext);
