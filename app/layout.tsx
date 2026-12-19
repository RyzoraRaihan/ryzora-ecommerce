import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { Header } from "@/components/header";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://ryzora-ecommerce.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "RYZORA — Smart Choice. Better Life.", template: "%s | RYZORA" },
  description: "Shop smartphones, gadgets and everyday tech essentials at RYZORA. Smart Choice. Better Life.",
  applicationName: "RYZORA",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "RYZORA",
    title: "RYZORA — Smart Choice. Better Life.",
    description: "Discover considered essentials, smart devices and everyday upgrades."
  },
  twitter: {
    card: "summary",
    title: "RYZORA — Smart Choice. Better Life.",
    description: "Smart Choice. Better Life."
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><Header />{children}<footer className="footer"><div className="container footer-inner"><Link href="/" className="footer-logo-link" aria-label="RYZORA home"><img src="/ryzora-logo.png" alt="RYZORA — Smart Choice. Better Life." className="footer-logo" /></Link><nav className="footer-links"><Link href="/track-order">Track Order</Link><Link href="/policies#delivery">Delivery</Link><Link href="/policies#returns">Returns</Link><Link href="/policies#privacy">Privacy</Link><Link href="/policies#terms">Terms</Link></nav><span>© {new Date().getFullYear()} RYZORA</span></div></footer></body></html>;
}
