"use client";
import { useEffect, useState } from "react";
import { trackMetaEvent } from "@/components/meta-pixel";
import { useRouter } from "next/navigation";

type Item={id:string;name:string;price:number;slug:string;image?:string|null;quantity?:number};
export function AddToCart({product,disabled,stockQuantity}:{product:Item;disabled:boolean;stockQuantity:number}) {
 const [added,setAdded]=useState(false);
 const [quantity,setQuantity]=useState(1);
 const router=useRouter();
 useEffect(() => { trackMetaEvent("ViewContent", { content_ids: [product.id], content_type: "product", content_name: product.name, value: product.price, currency: "BDT" }); }, [product.id, product.name, product.price]);
 function add(){
   trackMetaEvent("AddToCart", { content_ids: [product.id], content_type: "product", content_name: product.name, value: product.price * quantity, currency: "BDT" });
   const stored=localStorage.getItem("ryzora-cart");
   let cart:Item[]=[];
   try { const parsed=JSON.parse(stored||"[]"); cart=Array.isArray(parsed)?parsed:[]; } catch { cart=[]; }
   const old=cart.find((x)=>x.id===product.id);
   if(old) old.quantity=Math.min(stockQuantity,Math.max(0,Number(old.quantity)||0)+quantity);
   else cart.push({...product,quantity});
   localStorage.setItem("ryzora-cart",JSON.stringify(cart));
   setAdded(true);
   window.setTimeout(()=>setAdded(false),2200);
 }
 function orderNow(){
   localStorage.setItem("ryzora-buy-now",JSON.stringify([{...product,quantity}]));
   localStorage.setItem("ryzora-checkout-mode","buy-now");
   router.push("/checkout");
 }
 return <div className="product-purchase-wrap" aria-label="Purchase options">
   <div className="detail-quantity" aria-label="Select quantity">
     <span>Quantity</span>
     <div>
       <button type="button" aria-label="Decrease quantity" onClick={()=>setQuantity((q)=>Math.max(1,q-1))} disabled={disabled||quantity<=1}>−</button>
       <output aria-live="polite">{quantity}</output>
       <button type="button" aria-label="Increase quantity" onClick={()=>setQuantity((q)=>Math.min(Math.max(1,stockQuantity),q+1))} disabled={disabled||quantity>=stockQuantity}>+</button>
     </div>
     <small>{stockQuantity>0?`${stockQuantity} in stock`:"Out of stock"}</small>
     <strong className="detail-quantity-total">Subtotal: ৳{(product.price*quantity).toLocaleString("en-BD")}</strong>
   </div>
   <div className="product-purchase-actions">
     <button className="button button-dark" onClick={add} disabled={disabled}>{added?"Add more to cart ↗":"Add to cart ↗"}</button>
     <button className="button order-now-detail" onClick={orderNow} disabled={disabled}>BUY NOW →</button>
   </div>
 </div>;
}