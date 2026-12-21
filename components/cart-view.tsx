"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { money } from "@/lib/types";

type CartItem = { id: string; name: string; price: number; slug: string; quantity: number; image?: string | null };

export function CartView() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("ryzora-cart") || "[]");
      setItems(Array.isArray(stored) ? stored.filter((x) =>
        x && typeof x.id === "string" && typeof x.name === "string" &&
        typeof x.slug === "string" && Number.isFinite(Number(x.price)) &&
        Number(x.price) >= 0 && Number.isInteger(Number(x.quantity)) &&
        Number(x.quantity) > 0
      ).map((x) => ({...x, price:Number(x.price), quantity:Number(x.quantity)})) : []);
    } catch {
      setItems([]);
    }
    setReady(true);
  }, []);

  const total = useMemo(() => items.reduce((sum, item) => sum + item.price * item.quantity, 0), [items]);
  const itemCount = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);
  const deliveryProgress = Math.min(100, total / 1000 * 100);

  function save(next: CartItem[]) {
    setItems(next);
    localStorage.setItem("ryzora-cart", JSON.stringify(next));
  }

  function changeQuantity(id: string, quantity: number) {
    if (quantity < 1) return save(items.filter((item) => item.id !== id));
    save(items.map((item) => item.id === id ? { ...item, quantity: Math.min(99, quantity) } : item));
  }

  if (!ready) return <main className="container cart-page"><p className="muted">Loading your cart…</p></main>;

  return (
    <main className="container cart-page">
      <div className="cart-page-heading">
        <div><p className="eyebrow">YOUR SELECTION</p><h1>Shopping cart</h1><p>{itemCount} {itemCount === 1 ? "item" : "items"} ready for checkout</p></div>
        <Link href="/shop" className="cart-continue-link">← Continue shopping</Link>
      </div>
      {!items.length ? (
        <div className="empty-state cart-empty">
          <span className="cart-empty-mark" aria-hidden="true">R</span>
          <h2>Your cart is waiting</h2>
          <p>Explore the RYZORA collection and add something you love.</p>
          <Link className="button button-dark" href="/shop">Explore products ↗</Link>
        </div>
      ) : (
        <div className="cart-layout">
          <section className="cart-items" aria-label="Cart items">
            <div className="cart-list-heading"><span>Product</span><span>Quantity</span><span>Subtotal</span></div>
            {items.map((item) => (
              <article className="cart-item" key={item.id}>
                <Link href={`/product/${item.slug}`} className="cart-item-thumb" aria-label={`View ${item.name}`}>
                  {item.image ? <Image src={item.image} alt={item.name} width={120} height={120} sizes="88px" /> : <span>R</span>}
                </Link>
                <div className="cart-item-copy">
                  <Link href={`/product/${item.slug}`}><b>{item.name}</b></Link>
                  <span>{money(item.price)} each</span>
                  <button className="remove-item" onClick={() => changeQuantity(item.id, 0)}>Remove item</button>
                </div>
                <div className="quantity-control" aria-label={`Quantity for ${item.name}`}>
                  <button aria-label="Decrease quantity" onClick={() => changeQuantity(item.id, item.quantity - 1)}>−</button>
                  <output aria-live="polite">{item.quantity}</output>
                  <button aria-label="Increase quantity" onClick={() => changeQuantity(item.id, item.quantity + 1)} disabled={item.quantity >= 99}>+</button>
                </div>
                <b className="cart-line-total">{money(item.price * item.quantity)}</b>
              </article>
            ))}
            <div className="cart-list-footer"><span>Need more items?</span><Link href="/shop">Continue shopping ↗</Link></div>
          </section>
          <aside className="order-summary cart-summary">
            <p className="eyebrow">ORDER OVERVIEW</p><h2>Order summary</h2>
            <div className="summary-row"><span>Subtotal ({itemCount} items)</span><b>{money(total)}</b></div>
            <div className="cart-delivery-progress">
              <div className="cart-delivery-progress-label"><span>Free delivery progress</span><b>{Math.round(deliveryProgress)}%</b></div>
              <div><span style={{width:`${deliveryProgress}%`}} /></div>
              <p>{total >= 1000 ? "Great! Your order qualifies for free delivery." : `Add ${money(1000-total)} more to unlock free delivery.`}</p>
            </div>
            <div className="summary-row cart-delivery-note"><span>Delivery</span><b>{total >= 1000 ? "FREE" : "Calculated at checkout"}</b></div>
            <p className="muted">Delivery charges below ৳1,000: Dhaka ৳100, outside Dhaka ৳130.</p>
            <div className="summary-total"><span>Subtotal</span><b>{money(total)}</b></div>
            <Link className="button button-dark checkout-link" href="/checkout">Proceed to checkout ↗</Link>
            <div className="cart-trust-note"><span aria-hidden="true">✓</span><p><b>Cash on Delivery available</b><small>Review delivery and payment details at checkout.</small></p></div>
          </aside>
        </div>
      )}
    </main>
  );
}
