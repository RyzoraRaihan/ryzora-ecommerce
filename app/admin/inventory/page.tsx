import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";
import styles from "./inventory.module.css";

type Search = { q?: string; status?: string };

export default async function AdminInventory({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().toLowerCase();
  const status = params.status ?? "all";
  const supabase=await createClient();
  const {data:products,error}=await supabase.from("products").select("id,name,sku,price,stock_quantity,is_active,product_images(image_url,is_primary)").order("stock_quantity",{ascending:true});
  const rows=products??[];
  const out=rows.filter(p=>Number(p.stock_quantity)<=0);
  const low=rows.filter(p=>Number(p.stock_quantity)>0&&Number(p.stock_quantity)<=5);
  const healthy=rows.length-out.length-low.length;
  const units=rows.reduce((n,p)=>n+Number(p.stock_quantity||0),0);
  const retailValue=rows.reduce((n,p)=>n+Number(p.stock_quantity||0)*Number(p.price||0),0);
  const visibleRows = rows.filter((p) => {
    const qty = Number(p.stock_quantity || 0);
    const matchesQuery = !q || [p.name, p.sku ?? ""].some((value) => value.toLowerCase().includes(q));
    const matchesStatus = status === "all" || (status === "out" ? qty <= 0 : status === "low" ? qty > 0 && qty <= 5 : status === "healthy" ? qty > 5 : true);
    return matchesQuery && matchesStatus;
  });
  return <div className={styles.inventoryPage}>
    <div className="admin-heading"><div><p className="eyebrow">STOCK CONTROL</p><h1>Inventory</h1><p>Monitor stock levels and update quantities from product edit.</p></div><Link className="button button-dark" href="/admin/products/new">+ Add product</Link></div>
    <form method="get" className={styles.inventoryFilters} role="search" aria-label="Filter inventory">
      <label>Find product<input type="search" name="q" defaultValue={params.q ?? ""} placeholder="Product name or SKU" /></label>
      <label>Stock status<select name="status" defaultValue={status}><option value="all">All stock levels</option><option value="out">Out of stock</option><option value="low">Low stock (1–5)</option><option value="healthy">In stock (6+)</option></select></label>
      <button className="button button-dark" type="submit">Apply filters</button>
      <Link href="/admin/inventory" className={styles.resetFilters}>Reset</Link>
    </form>
    <div className="stats-grid inventory-stats"><div className="stat-card"><span>Products tracked</span><b>{rows.length}</b></div><div className="stat-card"><span>Out of stock</span><b>{out.length}</b></div><div className="stat-card"><span>Low stock (1–5)</span><b>{low.length}</b></div><div className="stat-card"><span>Total units</span><b>{units.toLocaleString("en-BD")}</b></div><div className="stat-card"><span>Retail stock value</span><b>{money(retailValue)}</b></div></div>
    {error?<div className="admin-panel"><p className="empty-state">Inventory could not be loaded. Please refresh or contact support.</p></div>:<>
      <section className="inventory-health" aria-label="Stock health overview"><div className="inventory-health-copy"><div><span className="eyebrow">STOCK HEALTH</span><b>Inventory overview</b></div><span>{rows.length ? Math.round(healthy/rows.length*100) : 0}% healthy products</span></div><div className="inventory-health-bar" role="img" aria-label={`${healthy} in stock, ${low.length} low stock, ${out.length} out of stock`}><span className="health-ok" style={{width:`${rows.length?healthy/rows.length*100:0}%`}}/><span className="health-low" style={{width:`${rows.length?low.length/rows.length*100:0}%`}}/><span className="health-out" style={{width:`${rows.length?out.length/rows.length*100:0}%`}}/></div><div className="inventory-health-legend"><span><i className="health-ok-dot"/>In stock <b>{healthy}</b></span><span><i className="health-low-dot"/>Low stock <b>{low.length}</b></span><span><i className="health-out-dot"/>Out of stock <b>{out.length}</b></span></div></section>
      {(out.length>0||low.length>0)&&<div className="inventory-alert"><b>Stock attention needed</b><span>{out.length} out of stock · {low.length} running low</span></div>}
      <div className="admin-panel table-wrap"><div className={styles.inventoryResults}><b>Inventory items</b><span>Showing {visibleRows.length} of {rows.length} products</span></div><table><thead><tr><th>Product</th><th>SKU</th><th>Unit price</th><th>Available</th><th>Stock status</th><th>Visibility</th><th>Action</th></tr></thead><tbody>
        {visibleRows.map(p=>{const qty=Number(p.stock_quantity||0);const status=qty<=0?"Out of stock":qty<=5?"Low stock":"In stock";const image=(p.product_images??[]).find((i:{is_primary:boolean;image_url:string})=>i.is_primary)?.image_url??(p.product_images??[])[0]?.image_url;return <tr key={p.id}><td><div className="inventory-product">{image?<img src={image} alt="" />:<span className="inventory-placeholder">R</span>}<b>{p.name}</b></div></td><td>{p.sku||"—"}</td><td>{money(p.price)}</td><td><b>{qty}</b></td><td><span className={"inventory-status "+(qty<=0?"is-out":qty<=5?"is-low":"is-ok")}>{status}</span></td><td>{p.is_active?"Active":"Hidden"}</td><td><Link href={`/admin/products/${p.id}`}>Update stock ↗</Link></td></tr>})}
      </tbody></table>{!rows.length&&<p className="empty-state">No products to track yet. Add your first product.</p>}{rows.length>0&&!visibleRows.length&&<p className="empty-state">No products match these filters. Try another search or reset filters.</p>}</div>
    </>}
  </div>;
}
