"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
type Item={id:string;name:string;slug:string;price:number;compare_at_price?:number|null;stock_quantity:number;image?:string|null};
const WISH="ryzora-wishlist", COMP="ryzora-compare";
function read(key:string):Item[]{try{return JSON.parse(localStorage.getItem(key)||"[]")}catch{return[]}}
function write(key:string,items:Item[]){localStorage.setItem(key,JSON.stringify(items));window.dispatchEvent(new Event("ryzora-lists-updated"))}
export function ProductSaveActions({item}:{item:Item}){
 const [wish,setWish]=useState(false),[comp,setComp]=useState(false),[message,setMessage]=useState("");
 useEffect(()=>{const sync=()=>{setWish(read(WISH).some(x=>x.id===item.id));setComp(read(COMP).some(x=>x.id===item.id))};sync();window.addEventListener("ryzora-lists-updated",sync);return()=>window.removeEventListener("ryzora-lists-updated",sync)},[item.id]);
 function toggle(key:string,active:boolean,label:string){const list=read(key);if(active){write(key,list.filter(x=>x.id!==item.id));setMessage(label+" removed")}else{if(key===COMP&&list.length>=3){setMessage("Compare up to 3 products");return}write(key,[...list,item]);setMessage(label+" saved")}}
 return <div className="product-save-actions"><button type="button" className={wish?"save-action is-active":"save-action"} onClick={()=>toggle(WISH,wish,"Wishlist")} aria-pressed={wish} aria-label={wish?"Remove from wishlist":"Add to wishlist"} title="Wishlist">{wish?"♥":"♡"}</button><button type="button" className={comp?"save-action is-active":"save-action"} onClick={()=>toggle(COMP,comp,"Comparison")} aria-pressed={comp} aria-label={comp?"Remove from comparison":"Add to comparison"} title="Compare">⇄</button>{message&&<span className="save-feedback" role="status">{message}</span>}</div>
}
export function SavedProductsPage({kind}:{kind:"wishlist"|"compare"}){
 const [items,setItems]=useState<Item[]>([]);
 useEffect(()=>{const key=kind==="wishlist"?WISH:COMP;const sync=()=>setItems(read(key));sync();window.addEventListener("ryzora-lists-updated",sync);return()=>window.removeEventListener("ryzora-lists-updated",sync)},[kind]);
 const key=kind==="wishlist"?WISH:COMP;
 function remove(id:string){const next=items.filter(x=>x.id!==id);write(key,next);setItems(next)}
 return <main className="container saved-page"><div className="saved-heading"><p className="eyebrow">YOUR RYZORA</p><h1>{kind==="wishlist"?"Your Wishlist":"Product Comparison"}</h1><p>{kind==="wishlist"?"Products you saved for later.":"Compare up to three products side by side."}</p></div>
 {items.length===0?<div className="saved-empty"><span>{kind==="wishlist"?"♡":"⇄"}</span><h2>{kind==="wishlist"?"Your wishlist is empty":"Nothing to compare yet"}</h2><p>Explore the collection and save products here.</p><Link className="button" href="/shop">Explore products</Link></div>:kind==="wishlist"?<div className="saved-grid">{items.map(item=><article className="saved-card" key={item.id}>{item.image&&<Link href={`/product/${item.slug}`}><img src={item.image} alt={item.name}/></Link>}<div><Link href={`/product/${item.slug}`}><h2>{item.name}</h2></Link><strong>৳{Number(item.price).toLocaleString("en-BD")}</strong><p>{item.stock_quantity>0?"In stock":"Out of stock"}</p><div className="saved-actions"><Link className="button" href={`/product/${item.slug}`}>View product</Link><button type="button" onClick={()=>remove(item.id)}>Remove</button></div></div></article>)}</div>:<div className="compare-table-wrap"><table className="compare-table"><tbody><tr><th>Product</th>{items.map(x=><td key={x.id}>{x.image&&<img src={x.image} alt={x.name}/>}<Link href={`/product/${x.slug}`}>{x.name}</Link></td>)}</tr><tr><th>Price</th>{items.map(x=><td key={x.id}>৳{Number(x.price).toLocaleString("en-BD")}</td>)}</tr><tr><th>Availability</th>{items.map(x=><td key={x.id}>{x.stock_quantity>0?"In stock":"Out of stock"}</td>)}</tr><tr><th>Action</th>{items.map(x=><td key={x.id}><Link className="button" href={`/product/${x.slug}`}>View</Link><button type="button" onClick={()=>remove(x.id)}>Remove</button></td>)}</tr></tbody></table></div>}
 </main>
}
