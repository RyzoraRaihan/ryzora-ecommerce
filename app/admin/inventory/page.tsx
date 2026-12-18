import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";

export default async function AdminInventory() {
  const supabase=await createClient();
  const {data:products,error}=await supabase.from("products").select("id,name,sku,price,stock_quantity,is_active,product_images(image_url,is_primary)").order("stock_quantity",{ascending:true});
  const rows=products??[];
  const out=rows.filter(p=>Number(p.stock_quantity)<=0);
  const low=rows.filter(p=>Number(p.stock_quantity)>0&&Number(p.stock_quantity)<=5);
  const units=rows.reduce((n,p)=>n+Number(p.stock_quantity||0),0);
  const retailValue=rows.reduce((n,p)=>n+Number(p.stock_quantity||0)*Number(p.price||0),0);
  return <>
    <div className="admin-heading"><div><p className="eyebrow">STOCK CONTROL</p><h1>Inventory</h1><p>Monitor stock levels and update quantities from product edit.</p></div><Link className="button button-dark" href="/admin/products/new">+ Add product</Link></div>
    <div className="stats-grid inventory-stats"><div className="stat-card"><span>Products tracked</span><b>{rows.length}</b></div><div className="stat-card"><span>Out of stock</span><b>{out.length}</b></div><div className="stat-card"><span>Low stock (1–5)</span><b>{low.length}</b></div><div className="stat-card"><span>Total units</span><b>{units.toLocaleString("en-BD")}</b></div><div className="stat-card"><span>Retail stock value</span><b>{money(retailValue)}</b></div></div>
    {error?<div className="admin-panel"><p className="empty-state">Inventory could not be loaded. Please refresh or contact support.</p></div>:<>
      {(out.length>0||low.length>0)&&<div className="inventory-alert"><b>Stock attention needed</b><span>{out.length} out of stock · {low.length} running low</span></div>}
      <div className="admin-panel table-wrap"><table><thead><tr><th>Product</th><th>SKU</th><th>Unit price</th><th>Available</th><th>Stock status</th><th>Visibility</th><th>Action</th></tr></thead><tbody>
        {rows.map(p=>{const qty=Number(p.stock_quantity||0);const status=qty<=0?"Out of stock":qty<=5?"Low stock":"In stock";const image=(p.product_images??[]).find((i:{is_primary:boolean;image_url:string})=>i.is_primary)?.image_url??(p.product_images??[])[0]?.image_url;return <tr key={p.id}><td><div className="inventory-product">{image?<img src={image} alt="" />:<span className="inventory-placeholder">R</span>}<b>{p.name}</b></div></td><td>{p.sku||"—"}</td><td>{money(p.price)}</td><td><b>{qty}</b></td><td><span className={"inventory-status "+(qty<=0?"is-out":qty<=5?"is-low":"is-ok")}>{status}</span></td><td>{p.is_active?"Active":"Hidden"}</td><td><Link href={`/admin/products/${p.id}`}>Update stock ↗</Link></td></tr>})}
      </tbody></table>{!rows.length&&<p className="empty-state">No products to track yet. Add your first product.</p>}</div>
    </>}
  </>;
}
