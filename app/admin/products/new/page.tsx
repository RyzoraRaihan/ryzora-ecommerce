import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ProductForm } from "../product-form";

export default async function NewProduct() {
  const supabase = await createClient();
  const { data: categories } = await supabase.from("categories").select("id,name").order("sort_order");
  return <><div className="admin-heading"><div><p className="eyebrow">CATALOGUE</p><h1>Add product</h1></div><Link href="/admin/products">← Back to products</Link></div><div className="admin-panel form-panel admin-product-editor"><ProductForm categories={categories ?? []} costPrice={null}/></div></>;
}
