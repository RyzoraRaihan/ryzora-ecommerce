"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { money } from "@/lib/types";

type CartItem = { id: string; name: string; price: number; slug: string; quantity: number; image?: string | null };
const CART_KEY = "ryzora-cart";
const CART_EVENT = "ryzora-cart-updated";

function readCart(): CartItem[] {
  try {
    const stored = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    if (!Array.isArray(stored)) return [];
    const normalized = new Map<string, CartItem>();
    for (const value of stored) {
      if (!value || typeof value.id !== "string" || typeof value.name !== "string" ||
          typeof value.slug !== "string" || !Number.isFinite(Number(value.price)) ||
          Number(value.price) < 0 || !Number.isInteger(Number(value.quantity)) ||
          Number(value.quantity) < 1) continue;
      const item: CartItem = {
        id: value.id,
        name: value.name,
        slug: value.slug,
        price: Number(value.price),
        quantity: Math.min(99, Number(value.quantity)),
        image: typeof value.image === "string" ? value.image : null
      };
      const previous = normalized.get(item.id);
      if (previous) previous.quantity = Math.min(99, previous.quantity + item.quantity);
      else normalized.set(item.id, item);
    }
    return Array.from(normalized.values());
  } catch {
    return [];
  }
}

export function CartView() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const syncCart = () => setItems(readCart());
    syncCart();
    setReady(true);
    window.addEventListener(CART_EVENT, syncCart);
    window.addEventListener("storage", syncCart);
    return () => {
      window.removeEventListener(CART_EVENT, syncCart);
      window.removeEventListener("storage", syncCart);
    };
  }, []);

  const total = useMemo(() => items.reduce((sum, item) => sum + item.price * item.quantity, 0), [items]);
  const itemCount = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);
  const deliveryProgress = Math.min(100, total / 1000 * 100);

  function save(next: CartItem[]) {
    setItems(next);
    localStorage.setItem(CART_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(CART_EVENT));
  }

  function changeQuantity(id: string, quantity: number) {
    if (quantity < 1) return save(items.filter(item => item.id !== id));
    save(items.map(item => item.id === id ? { ...item, quantity: Math.min(99, quantity) } : item));
  }

  if (!ready) return <main className="container cart-page cart-page-v2"><p className="muted">Loading your cart…</p></main>;

  return (
    <main className="container cart-page cart-page-v2">
      <div className="cart-page-heading">
        <div>
          <p className="eyebrow">YOUR RYZORA SELECTION</p>
          <h1>Shopping cart</h1>
          <p>{itemCount} {itemCount === 1 ? "item" : "items"} ready for checkout</p>
        </div>
        <Link href="/shop" className="cart-continue-link">← Continue shopping</Link>
      </div>

      {!items.length ? (
        <div className="empty-state cart-empty" role="status">
          <span className="cart-empty-mark" aria-hidden="true">R</span>
          <h2>Your cart is waiting</h2>
          <p>Explore the RYZORA collection and add something you love.</p>
          <Link className="button button-dark" href="/shop">Explore products <span aria-hidden="true">↗</span></Link>
        </div>
      ) : (
        <div className="cart-layout">
          <section className="cart-items" aria-label="Cart items">
            <div className="cart-list-heading"><span>Product</span><span>Quantity</span><span>Subtotal</span></div>
            {items.map(item => (
              <article className="cart-item" key={item.id}>
                <Link href={`/product/${item.slug}`} className="cart-item-thumb" aria-label={`View ${item.name}`}>
                  {item.image ? <Image src={item.image} alt={item.name} width={120} height={120} sizes="(max-width: 600px) 64px, 82px" /> : <span aria-hidden="true">R</span>}
                </Link>
                <div className="cart-item-copy">
                  <Link href={`/product/${item.slug}`}><b>{item.name}</b></Link>
                  <span>{money(item.price)} each</span>
                  <button type="button" className="remove-item" onClick={() => changeQuantity(item.id, 0)} aria-label={`Remove ${item.name} from cart`}>Remove item</button>
                </div>
                <div className="quantity-control" role="group" aria-label={`Quantity for ${item.name}`}>
                  <button type="button" aria-label={`Decrease ${item.name} quantity`} onClick={() => changeQuantity(item.id, item.quantity - 1)}>−</button>
                  <output aria-live="polite">{item.quantity}</output>
                  <button type="button" aria-label={`Increase ${item.name} quantity`} onClick={() => changeQuantity(item.id, item.quantity + 1)} disabled={item.quantity >= 99}>+</button>
                </div>
                <b className="cart-line-total">{money(item.price * item.quantity)}</b>
              </article>
            ))}
            <div className="cart-list-footer"><span>Need more items?</span><Link href="/shop">Continue shopping ↗</Link></div>
          </section>

          <aside className="order-summary cart-summary" aria-label="Order summary">
            <p className="eyebrow">ORDER OVERVIEW</p>
            <h2>Order summary</h2>
            <div className="summary-row"><span>Subtotal ({itemCount} items)</span><b>{money(total)}</b></div>
            <div className="cart-delivery-progress">
              <div className="cart-delivery-progress-label"><span>Free delivery progress</span><b>{Math.round(deliveryProgress)}%</b></div>
              <div className="cart-delivery-track" role="progressbar" aria-label="Free delivery progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(deliveryProgress)}><span style={{ width: `${deliveryProgress}%` }} /></div>
              <p>{total >= 1000 ? "Great! Your order qualifies for free delivery." : `Add ${money(1000 - total)} more to unlock free delivery.`}</p>
            </div>
            <div className="summary-row cart-delivery-note"><span>Delivery</span><b>{total >= 1000 ? "FREE" : "Calculated at checkout"}</b></div>
            <p className="muted">Orders below ৳1,000: Dhaka ৳100, outside Dhaka ৳130. Final charge is confirmed at checkout.</p>
            <div className="summary-total"><span>Subtotal</span><b>{money(total)}</b></div>
            <Link className="button button-dark checkout-link" href="/checkout">Proceed to checkout <span aria-hidden="true">↗</span></Link>
            <div className="cart-trust-note"><span aria-hidden="true">✓</span><p><b>Cash on Delivery available</b><small>Review your delivery address and payment details at checkout.</small></p></div>
          </aside>
        </div>
      )}
    </main>
  );
}
