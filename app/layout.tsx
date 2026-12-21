import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { Header } from "@/components/header";
import { MetaPixel } from "@/components/meta-pixel";

const siteUrl = "https://ryzorabd.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "RYZORA Bangladesh | Shop Gadgets & Mobile Accessories Online", template: "%s | RYZORA Bangladesh" },
  description: "Shop mobile accessories, gadgets and everyday tech essentials online in Bangladesh at RYZORA. Enjoy carefully selected products, secure checkout and Cash on Delivery. Smart Choice. Better Life.",
  applicationName: "RYZORA", category: "ecommerce",
  keywords: ["RYZORA", "RYZORA Bangladesh", "RYZORA online shop", "buy gadgets online Bangladesh", "mobile accessories Bangladesh", "smart gadgets Bangladesh", "online shopping Bangladesh", "mobile charger", "wireless earbuds", "headphones", "power bank", "WiFi router"],
  icons: { icon: "/ryzora-logo.png", shortcut: "/ryzora-logo.png", apple: "/ryzora-logo.png" },
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: siteUrl, siteName: "RYZORA Bangladesh", locale: "en_BD", title: "RYZORA Bangladesh | Shop Gadgets & Mobile Accessories Online", description: "Discover mobile accessories, smart gadgets and everyday tech essentials at RYZORA. Smart Choice. Better Life." },
  twitter: { card: "summary_large_image", title: "RYZORA Bangladesh | Smart Choice. Better Life.", description: "Shop mobile accessories and smart gadgets online in Bangladesh at RYZORA." },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } }
};

const websiteSchema = { "@context": "https://schema.org", "@type": "WebSite", name: "RYZORA Bangladesh", alternateName: "RYZORA", url: siteUrl, inLanguage: "en-BD" };
const organizationSchema = { "@context": "https://schema.org", "@type": "Organization", name: "RYZORA", url: siteUrl, email: "info@ryzorabd.com", telephone: "+8801886996632", slogan: "Smart Choice. Better Life.", sameAs: ["https://facebook.com/ryzorabd"] };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en-BD"><head><link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" /></head><body>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema).replace(/</g, "\\u003c") }} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema).replace(/</g, "\\u003c") }} />
    <MetaPixel /><Header />{children}
    <footer className="footer">
      <div className="footer-trust-strip">
        <div className="container footer-trust-grid">
          <div><span aria-hidden="true">✓</span><p><strong>Cash on Delivery</strong><small>Pay when your order arrives</small></p></div>
          <div><span aria-hidden="true">↗</span><p><strong>Free Delivery ৳1,000+</strong><small>On qualifying orders</small></p></div>
          <div><span aria-hidden="true">◎</span><p><strong>Order Tracking</strong><small>Follow your delivery progress</small></p></div>
          <div><span aria-hidden="true">☏</span><p><strong>Customer Support</strong><small>We’re here to help</small></p></div>
        </div>
      </div>
      <div className="container footer-inner">
        <div className="footer-brand-payment">
          <div className="footer-brand-intro">
            <Link href="/" className="footer-logo-link" aria-label="RYZORA home"><img src="/ryzora-logo.png" alt="RYZORA — Smart Choice. Better Life." className="footer-logo" /></Link>
            <p className="footer-tagline">Smart Choice. Better Life.</p>
            <p className="footer-about">Thoughtfully selected gadgets and everyday tech essentials, delivered across Bangladesh.</p>
          </div>
          <div className="footer-payments" aria-label="Accepted payment methods">
            <span className="footer-payment-title">PAYMENT OPTIONS</span>
            <div className="footer-payment-icons"><img src="/payment-methods.png" alt="bKash, Cash on Delivery, Nagad, SSLCommerz and upay" className="footer-payment-methods-image" /></div>
            <small className="footer-payment-note">Cash on Delivery available. Other displayed methods depend on checkout availability.</small>
          </div>
        </div>
        <div className="footer-columns">
          <div className="footer-column"><h2>Explore</h2><Link href="/shop">Shop All</Link><Link href="/#categories">Categories</Link><Link href="/#flash-sale">Flash Sale</Link><Link href="/wishlist">Wishlist</Link></div>
          <div className="footer-column"><h2>Help & Information</h2><Link href="/track-order">Track Your Order</Link><Link href="/policies#delivery">Delivery Information</Link><Link href="/policies#returns">Returns & Refunds</Link><Link href="/policies#privacy">Privacy Policy</Link><Link href="/policies#terms">Terms & Conditions</Link></div>
          <div className="footer-column footer-contact"><h2>Get in touch</h2><a href="https://wa.me/8801886996632" target="_blank" rel="noopener noreferrer">WhatsApp: 01886-996632</a><a href="mailto:info@ryzorabd.com">info@ryzorabd.com</a><a href="https://facebook.com/ryzorabd" target="_blank" rel="noopener noreferrer">Facebook</a><small>Customer support via WhatsApp and email.</small></div>
        </div>
        <div className="footer-bottom"><span className="footer-copyright">© {new Date().getFullYear()} RYZORA. All rights reserved.</span><span className="footer-bottom-note">Smart Choice. Better Life.</span></div>
      </div>
    </footer>
  </body></html>;
}
