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
      setItems(Array.isArray(stored) ? stored.filter((x) => x && typeof x.id === "string" && Number.isFinite(Number(x.price)) && Number.isInteger(Number(x.quantity)) && Number(x.quantity) > 0) : []);
    } catch {
      setItems([]);
    }
    setReady(true);
  }, []);

  const total = useMemo(() => items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0), [items]);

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
      <div className="admin-heading"><div><p className="eyebrow">YOUR SELECTION</p><h1>Shopping cart</h1><p>Review your items before checkout.</p></div><Link href="/" className="text-link">Continue shopping ↗</Link></div>
      {!items.length ? <div className="empty-state cart-empty">Your cart is empty. Explore the RYZORA collection to find something you love.<p><Link className="button button-dark" href="/">Explore products</Link></p></div> : (
        <div className="cart-layout">
          <section className="cart-items">{items.map((item) => (
            <article className="cart-item" key={item.id}>
              <Link href={`/product/${item.slug}`} className="cart-item-thumb">{item.image ? <Image src={item.image} alt={item.name} width={120} height={120} sizes="88px" /> : <span>R</span>}</Link>
              <div className="cart-item-copy"><Link href={`/product/${item.slug}`}><b>{item.name}</b></Link><span>{money(item.price)} each</span></div>
              <div className="quantity-control"><button aria-label="Decrease quantity" onClick={() => changeQuantity(item.id, item.quantity - 1)}>−</button><span>{item.quantity}</span><button aria-label="Increase quantity" onClick={() => changeQuantity(item.id, item.quantity + 1)}>+</button></div>
              <b className="cart-line-total">{money(item.price * item.quantity)}</b>
              <button className="remove-item" onClick={() => changeQuantity(item.id, 0)}>Remove</button>
            </article>
          ))}</section>
          <aside className="order-summary"><h2>Order summary</h2><div className="summary-row"><span>Subtotal</span><b>{money(total)}</b></div><p className="muted">Delivery charges are confirmed at checkout.</p><div className="cart-delivery-progress"><p>{total >= 1000 ? "You unlocked free delivery!" : `Add ${money(1000-total)} more to unlock free delivery.`}</p><div><span style={{width:`${Math.min(100,total/1000*100)}%`}}/></div></div><div className="summary-total"><span>Estimated total</span><b>{money(total)}</b></div><Link className="button button-dark checkout-link" href="/checkout">Proceed to checkout ↗</Link></aside>
        </div>
      )}
    </main>
  );
}
