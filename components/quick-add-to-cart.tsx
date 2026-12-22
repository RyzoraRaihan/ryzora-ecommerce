"use client";
import { useState } from "react";
import { trackMetaEvent } from "@/components/meta-pixel";
type QuickAddItem = { id: string; name: string; price: number; slug: string; image?: string | null; quantity?: number };
export function QuickAddToCart({ product, stockQuantity }: { product: QuickAddItem; stockQuantity: number }) {
  const [message, setMessage] = useState("");
  function add() {
    if (stockQuantity < 1) return;
    let cart: QuickAddItem[] = [];
    try { const parsed = JSON.parse(localStorage.getItem("ryzora-cart") || "[]"); cart = Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.id === "string" && Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0) : []; } catch { cart = []; }
    const existing = cart.find((item) => item.id === product.id);
    if (existing) existing.quantity = Math.min(stockQuantity, Math.min(99, Number(existing.quantity || 0) + 1));
    else cart.push({ ...product, quantity: 1 });
    localStorage.setItem("ryzora-cart", JSON.stringify(cart));
    trackMetaEvent("AddToCart", { content_ids: [product.id], content_type: "product", content_name: product.name, value: product.price, currency: "BDT" });
    window.dispatchEvent(new Event("ryzora-cart-updated"));
    setMessage("Added to cart");
    window.setTimeout(() => setMessage(""), 1800);
  }
  return <div className="quick-add-wrap"><button type="button" className="button quick-add-button" onClick={add} disabled={stockQuantity < 1}>+ QUICK ADD</button><span className="quick-add-feedback" role="status" aria-live="polite">{message}</span></div>;
}