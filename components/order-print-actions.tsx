"use client";
import { useState } from "react";
import { Printer, Tag } from "lucide-react";

type Item={product_name:string;sku:string|null;unit_price:number;quantity:number;line_total:number};
type Props={orderNumber:string;placedAt:string;recipient:string;phone:string;address:string;payment:string;items:Item[];subtotal:number;discount:number;delivery:number;total:number};
const taka=(n:number)=>"৳"+Number(n||0).toLocaleString("en-BD",{maximumFractionDigits:2});
export default function OrderPrintActions(p:Props){
 const [mode,setMode]=useState<"invoice"|"label">("invoice");
 const print=(m:"invoice"|"label")=>{setMode(m);requestAnimationFrame(()=>window.print())};
 return <>
  <div className="order-print-actions">
   <button type="button" onClick={()=>print("invoice")}><Printer size={16}/> Invoice Print</button>
   <button type="button" onClick={()=>print("label")}><Tag size={16}/> Shipping Label</button>
  </div>
  <div className={`print-document print-${mode}`}>
   {mode==="invoice"?<>
    <header className="print-brand"><strong>RYZORA</strong><span>Smart Choice. Better Life.</span></header>
    <h1>INVOICE</h1><div className="print-meta"><b>Order: {p.orderNumber}</b><span>Date: {new Date(p.placedAt).toLocaleDateString("en-BD")}</span></div>
    <section className="print-customer"><b>Bill To</b><strong>{p.recipient||"Customer"}</strong><span>{p.phone}</span><span>{p.address}</span><span>Payment: {p.payment}</span></section>
    <table><thead><tr><th>Product</th><th>SKU</th><th>Qty</th><th>Unit Price</th><th>Total</th></tr></thead><tbody>{p.items.map((it,i)=><tr key={i}><td>{it.product_name}</td><td>{it.sku||"-"}</td><td>{it.quantity}</td><td>{taka(it.unit_price)}</td><td>{taka(it.line_total)}</td></tr>)}</tbody></table>
    <div className="print-totals"><div><span>Subtotal</span><b>{taka(p.subtotal)}</b></div><div><span>Discount</span><b>- {taka(p.discount)}</b></div><div><span>Delivery</span><b>{taka(p.delivery)}</b></div><div className="print-grand"><span>Grand Total</span><b>{taka(p.total)}</b></div></div>
    <footer>Thank you for shopping with RYZORA · 01886-996632</footer>
   </>:<>
    <div className="label-brand">RYZORA <small>SHIPPING LABEL</small></div><div className="label-order">ORDER #{p.orderNumber}</div>
    <div className="label-to">DELIVER TO</div><h1>{p.recipient||"Customer"}</h1><div className="label-phone">{p.phone}</div><p className="label-address">{p.address}</p><div className="label-payment">{p.payment}</div><div className="label-cod">HANDLE WITH CARE</div>
   </>}
  </div>
 </>;
}
