"use client";
import { useState } from "react";
type Item={id:string;name:string;price:number;slug:string};
export function AddToCart({product,disabled}:{product:Item;disabled:boolean}) {
 const [added,setAdded]=useState(false);
 function add(){const cart=JSON.parse(localStorage.getItem("ryzora-cart")||"[]");const old=cart.find((x:Item&{quantity:number})=>x.id===product.id);if(old)old.quantity++;else cart.push({...product,quantity:1});localStorage.setItem("ryzora-cart",JSON.stringify(cart));setAdded(true);}
 return <button className="button button-dark" onClick={add} disabled={disabled}>{added?"Added to cart ✓":"Add to cart ↗"}</button>;
}
