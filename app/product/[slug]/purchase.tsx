"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
type Item={id:string;name:string;price:number;slug:string};
export function AddToCart({product,disabled}:{product:Item;disabled:boolean}) {
 const [added,setAdded]=useState(false);
 const router=useRouter();
 function add(){const cart=JSON.parse(localStorage.getItem("ryzora-cart")||"[]");const old=cart.find((x:Item&{quantity:number})=>x.id===product.id);if(old)old.quantity++;else cart.push({...product,quantity:1});localStorage.setItem("ryzora-cart",JSON.stringify(cart));setAdded(true);}
 function orderNow(){localStorage.setItem("ryzora-buy-now",JSON.stringify([{...product,quantity:1}]));localStorage.setItem("ryzora-checkout-mode","buy-now");router.push("/checkout");}
 return <div className="product-purchase-actions">
   <button className="button button-dark" onClick={add} disabled={disabled}>{added?"Added to cart ✓":"Add to cart ↗"}</button>
   <button className="button order-now-detail" onClick={orderNow} disabled={disabled}>ORDER NOW →</button>
 </div>;
}
