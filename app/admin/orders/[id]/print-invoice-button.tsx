"use client";

export default function PrintInvoiceButton(){
  return <button type="button" className="button button-dark" onClick={()=>window.print()}>Print / Save PDF</button>;
}
