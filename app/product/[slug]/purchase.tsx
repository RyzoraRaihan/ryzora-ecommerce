"use client";
import { useEffect, useState } from "react";
import { trackMetaEvent } from "@/components/meta-pixel";
import { useRouter } from "next/navigation";
type Item={id:string;name:string;price:number;slug:string};
export function AddToCart({product,disabled}:{product:Item;disabled:boolean}) {
 const [added,setAdded]=useState(false);
 const router=useRouter();
 useEffect(() => { trackMetaEvent("ViewContent", { content_ids: [product.id], content_type: "product", content_name: product.name, value: product.price, currency: "BDT" }); }, [product.id, product.name, product.price]);
 function add(){trackMetaEvent("AddToCart", { content_ids: [product.id], content_type: "product", content_name: product.name, value: product.price, currency: "BDT" });const cart=JSON.parse(localStorage.getItem("ryzora-cart")||"[]");const old=cart.find((x:Item&{quantity:number})=>x.id===product.id);if(old)old.quantity++;else cart.push({...product,quantity:1});localStorage.setItem("ryzora-cart",JSON.stringify(cart));setAdded(true);}
 function orderNow(){trackMetaEvent("InitiateCheckout", { content_ids: [product.id], content_type: "product", value: product.price, currency: "BDT", num_items: 1 });localStorage.setItem("ryzora-buy-now",JSON.stringify([{...product,quantity:1}]));localStorage.setItem("ryzora-checkout-mode","buy-now");router.push("/checkout");}
 return <div className="product-purchase-actions">
   <button className="button button-dark" onClick={add} disabled={disabled}>{added?"Added to cart ✓":"Add to cart ↗"}</button>
   <button className="button order-now-detail" onClick={orderNow} disabled={disabled}>BUY NOW →</button>
 </div>;
}
