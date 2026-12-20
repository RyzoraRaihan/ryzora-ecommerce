import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { Header } from "@/components/header";
import { MetaPixel } from "@/components/meta-pixel";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://ryzora-ecommerce.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "RYZORA SMART CHOICE", template: "%s | RYZORA SMART CHOICE" },
  description: "Shop smartphones, gadgets and everyday tech essentials at RYZORA. Smart Choice. Better Life.",
  applicationName: "RYZORA SMART CHOICE",
  icons: { icon: "https://imrs.cartup.com/api/v1/image-resize?imageUrl=https://sl-dev-s3.s3.amazonaws.com/seller/home/bdae1ee1-9243-4237-aec7-7d72893bee59.png&width=168" },
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "RYZORA",
    title: "RYZORA SMART CHOICE",
    description: "Discover considered essentials, smart devices and everyday upgrades."
  },
  twitter: {
    card: "summary",
    title: "RYZORA SMART CHOICE",
    description: "Smart Choice. Better Life."
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><MetaPixel /><Header />{children}<footer className="footer"><div className="container footer-inner">
    <div className="footer-brand-payment">
      <div className="footer-brand-intro">
        <Link href="/" className="footer-logo-link" aria-label="RYZORA home"><img src="/ryzora-logo.png" alt="RYZORA — Smart Choice. Better Life." className="footer-logo" /></Link>
      </div>
      <div className="footer-payments" aria-label="Accepted payment methods">
        <span className="footer-payment-title">WE ACCEPT</span>
        <div className="footer-payment-icons"><img src="/payment-methods.png" alt="bKash, Cash on Delivery, Nagad, SSLCommerz and upay" className="footer-payment-methods-image" /></div>
      </div>
    </div>
    <nav className="footer-links"><Link href="/track-order">Track Order</Link><Link href="/policies#delivery">Delivery</Link><Link href="/policies#returns">Returns</Link><Link href="/policies#privacy">Privacy</Link><Link href="/policies#terms">Terms</Link><a href="https://facebook.com/ryzorabd" target="_blank" rel="noopener noreferrer" aria-label="Visit the official RYZORA Facebook Page">Facebook</a><a className="footer-support-link" href="https://wa.me/8801886996632" target="_blank" rel="noopener noreferrer" aria-label="Chat with RYZORA customer support on WhatsApp">🎧 Customer Support</a><a className="footer-email-link" href="mailto:info@ryzorabd.com" aria-label="Email RYZORA">✉ info@ryzorabd.com</a></nav>
    <span className="footer-copyright">© {new Date().getFullYear()} RYZORA</span>
  </div></footer></body></html>;
}
