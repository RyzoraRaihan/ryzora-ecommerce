import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ProductForm } from "../product-form";

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data }, { data: categories }, { data: costRecord }] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).single(),
    supabase.from("categories").select("id,name").order("sort_order"),
    supabase.from("product_costs").select("cost_price").eq("product_id", id).maybeSingle()
  ]);
  if (!data) notFound();
  return <><div className="admin-heading"><div><p className="eyebrow">CATALOGUE</p><h1>Edit product</h1></div><Link href="/admin/products">← Back to products</Link></div><div className="admin-panel form-panel admin-product-editor"><ProductForm product={data} categories={categories ?? []} costPrice={costRecord?.cost_price ?? null}/></div></>;
}
