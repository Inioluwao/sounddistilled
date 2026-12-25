"use client";

import { useEffect } from "react";

/** Tells the shop this product was looked at (for "Works well with"). Sends only the product id. */
export function TrackView({ productId }: { productId: string }) {
  useEffect(() => {
    fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId }), keepalive: true }).catch(() => {});
  }, [productId]);
  return null;
}
