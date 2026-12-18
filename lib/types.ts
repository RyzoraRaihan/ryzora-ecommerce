export type Product = {
  id: string; name: string; slug: string; description: string | null;
  short_description: string | null; price: number; compare_at_price: number | null;
  sku: string | null; stock_quantity: number; is_active: boolean; is_featured: boolean;
  category_id: string | null; created_at: string;
  product_images?: { image_url: string; alt_text: string | null; is_primary: boolean }[];
};
export type Category = { id: string; name: string; slug: string; image_url: string | null };
export const money = (amount: number) =>
  new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", maximumFractionDigits: 0 }).format(amount);
