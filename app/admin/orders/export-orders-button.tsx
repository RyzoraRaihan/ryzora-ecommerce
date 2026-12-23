"use client";

type ExportOrder={order_number:string;placed_at:string;recipient:string;phone:string;payment_method:string;payment_status:string;total_amount:number;status:string};

function csvCell(value: string | number){
  const text=String(value??"");
  const safe=/^[=+@\\-\\t\\r]/.test(text)?"'"+text:text;
  return `"${safe.replace(/"/g,'""')}"`;
}

export default function ExportOrdersButton({orders}:{orders:ExportOrder[]}){
  function download(){
    const headers=["Order number","Placed at","Customer","Phone","Payment method","Payment status","Total amount (BDT)","Fulfilment status"];
    const rows=orders.map(o=>[o.order_number,o.placed_at,o.recipient,o.phone,o.payment_method,o.payment_status,o.total_amount,o.status]);
    const csv="\\uFEFF"+[headers,...rows].map(row=>row.map(csvCell).join(",")).join("\\r\\n");
    const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});
    const url=URL.createObjectURL(blob);
    const link=document.createElement("a");
    link.href=url;link.download=`ryzora-orders-${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
  }
  return <button type="button" className="button button-dark" onClick={download} disabled={!orders.length}>Export CSV</button>;
}
