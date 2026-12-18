import Link from "next/link";
import { ProductForm } from "../product-form";
export default function NewProduct(){return <><div className="admin-heading"><div><p className="eyebrow">CATALOGUE</p><h1>Add product</h1></div><Link href="/admin/products">← Back to products</Link></div><div className="admin-panel form-panel"><ProductForm/></div></>}
