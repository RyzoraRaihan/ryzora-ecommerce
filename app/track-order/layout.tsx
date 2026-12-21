import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Track Your Order",
  description: "Track your RYZORA order using your order ID or checkout phone number.",
  alternates: { canonical: "/track-order" },
  openGraph: { url: "https://ryzorabd.com/track-order" }
};

export default function TrackOrderLayout({ children }: { children: React.ReactNode }) {
  return children;
}
