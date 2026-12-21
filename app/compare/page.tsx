import type { Metadata } from "next";
import { SavedProductsPage } from "@/components/product-save-actions";
export const metadata: Metadata = { title: "Compare Products | RYZORA", robots: { index: false, follow: false } };
export default function ComparePage(){ return <SavedProductsPage kind="compare"/>; }
