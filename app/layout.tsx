import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { Header } from "@/components/header";
import { MetaPixel } from "@/components/meta-pixel";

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
  return <html lang="en"><body><MetaPixel /><Header />{children}<footer className="footer"><div className="container footer-inner">
    <div className="footer-brand-payment">
      <Link href="/" className="footer-logo-link" aria-label="RYZORA home"><img src="/ryzora-logo.png" alt="RYZORA — Smart Choice. Better Life." className="footer-logo" /></Link>
      <div className="footer-payments" aria-label="Accepted payment methods">
        <span className="footer-payment-title">WE ACCEPT</span>
        <div className="footer-payment-icons">
          <span className="payment-icon payment-cod"><span className="payment-cod-symbol">৳</span><b>COD</b></span>
          <span className="payment-icon payment-bkash"><b>bKash</b></span>
          <span className="payment-icon payment-nagad"><b>Nagad</b></span>
          <span className="payment-icon payment-rocket"><b>Rocket</b></span>
          <span className="payment-icon payment-upay"><b>upay</b></span>
        </div>
      </div>
    </div>
    <nav className="footer-links"><Link href="/track-order">Track Order</Link><Link href="/policies#delivery">Delivery</Link><Link href="/policies#returns">Returns</Link><Link href="/policies#privacy">Privacy</Link><Link href="/policies#terms">Terms</Link><a href="https://facebook.com/ryzorabd" target="_blank" rel="noopener noreferrer" aria-label="Visit the official RYZORA Facebook Page">Facebook</a></nav>
    <span className="footer-copyright">© {new Date().getFullYear()} RYZORA</span>
  </div></footer></body></html>;
}
