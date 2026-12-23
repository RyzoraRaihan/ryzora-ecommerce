import Link from "next/link";

export const metadata = {
  title: "Wishlist",
  description: "Your saved RYZORA products."
};

export default function WishlistPage() {
  return (
    <main className="section container wishlist-page">
      <p className="eyebrow">YOUR SAVED ITEMS</p>
      <h1>Wishlist</h1>
      <p>Your favourite products will be kept here for easy access.</p>
      <Link className="button button-dark" href="/#featured">Explore products</Link>
    </main>
  );
}
