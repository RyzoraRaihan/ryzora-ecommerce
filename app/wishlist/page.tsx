import type { Metadata } from "next";
import { SavedProductsPage } from "@/components/product-save-actions";
export const metadata: Metadata = { title: "Your Wishlist | RYZORA", robots: { index: false, follow: false } };
export default function WishlistPage(){ return <SavedProductsPage kind="wishlist"/>; }
