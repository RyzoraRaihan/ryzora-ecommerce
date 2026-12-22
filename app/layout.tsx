import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { Header } from "@/components/header";
import { MobileScrollHeader } from "@/components/mobile-scroll-header";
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
    <MetaPixel /><MobileScrollHeader /><Link href="#main-content" className="skip-to-content">Skip to main content</Link><Header /><div id="main-content" tabIndex={-1}>{children}</div>
    <footer className="footer">
      <div className="footer-trust-strip">
        <div className="container footer-trust-grid">
          <div><span aria-hidden="true">✓</span><p><strong>Cash on Delivery</strong><small>Pay when your order arrives</small></p></div>
          <div><span aria-hidden="true">↗</span><p><strong>Free Delivery ৳1,000+</strong><small>On qualifying orders</small></p></div>
          <div><span aria-hidden="true">◎</span><p><strong>Order Tracking</strong><small>Follow your delivery progress</small></p></div>
          <a className="footer-support-link" href="https://wa.me/8801886996632" target="_blank" rel="noopener noreferrer" aria-label="Contact RYZORA customer support on WhatsApp"><span aria-hidden="true">☏</span><p><strong>Customer Support</strong><small>We’re here to help</small></p></a>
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
          </div>
        </div>
        <div className="footer-columns">
          <div className="footer-column"><h2>Explore</h2><Link href="/shop">Shop All</Link><Link href="/#categories">Categories</Link><Link href="/#flash-sale">Flash Sale</Link><Link href="/wishlist">Wishlist</Link></div>
          <div className="footer-column"><h2>Help & Information</h2><Link href="/track-order">Track Your Order</Link><Link href="/policies#delivery">Delivery Information</Link><Link href="/policies#returns">Returns & Refunds</Link><Link href="/policies#privacy">Privacy Policy</Link><Link href="/policies#terms">Terms & Conditions</Link></div>
          <div className="footer-column footer-contact"><h2>Get in touch</h2><div className="footer-social-links" aria-label="RYZORA contact and social media"><a href="https://wa.me/8801886996632" target="_blank" rel="noopener noreferrer" aria-label="Chat with RYZORA on WhatsApp" title="WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 3.5A11.8 11.8 0 0 0 2 17.7L.5 23.5l6-1.6A11.8 11.8 0 0 0 20.5 3.5ZM12 21a9.8 9.8 0 0 1-5-1.4l-.4-.2-3.5.9.9-3.4-.2-.4A9.8 9.8 0 1 1 12 21Zm5.4-7.3c-.3-.2-1.8-.9-2.1-1s-.5-.2-.7.2-.8 1-.9 1.2-.3.2-.6.1a8 8 0 0 1-2.4-1.5 9 9 0 0 1-1.6-2c-.2-.3 0-.5.1-.6l.5-.6.2-.5c.1-.2 0-.4 0-.6l-1-2.3c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4s-1.2 1.2-1.2 2.8 1.2 3.2 1.4 3.4a11 11 0 0 0 4.3 3.8c.6.3 1.1.5 1.5.6.6.2 1.2.2 1.7.1.5-.1 1.8-.7 2.1-1.4s.3-1.3.2-1.4-.3-.2-.6-.3Z"/></svg></a><a href="mailto:info@ryzorabd.com" aria-label="Email RYZORA" title="Email"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm9 8L3.5 7h17L12 13Zm0 2.3L3 9v8h18V9l-9 6.3Z"/></svg></a><a href="https://www.facebook.com/ryzorabd/" target="_blank" rel="noopener noreferrer" aria-label="RYZORA on Facebook" title="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.5 1.6-1.5h1.7V3.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.3H7.3v3.2h2.8V21z"/></svg></a><a href="https://tiktok.com/@ryzo_ra" target="_blank" rel="noopener noreferrer" aria-label="RYZORA on TikTok" title="TikTok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.6 8.2a6.8 6.8 0 0 1-4.1-1.4v7.1a5.5 5.5 0 1 1-4.8-5.4v3.1a2.5 2.5 0 1 0 1.8 2.4V2.5h3a6.8 6.8 0 0 0 4.1 3.1z"/></svg></a><a href="https://m.youtube.com/@ryzo_ra" target="_blank" rel="noopener noreferrer" aria-label="RYZORA on YouTube" title="YouTube"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23 7.1a3 3 0 0 0-2.1-2.1C19 4.5 12 4.5 12 4.5s-7 0-8.9.5A3 3 0 0 0 1 7.1 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.9A3 3 0 0 0 3.1 19c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.9 31 31 0 0 0-.5-4.9ZM9.8 15.5v-7l6 3.5z"/></svg></a><a href="https://www.instagram.com/ryzora_bangladesh?dmpr=c2VyOXA1cnc1cXJw" target="_blank" rel="noopener noreferrer" aria-label="RYZORA on Instagram" title="Instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.7" cy="6.5" r="1" className="social-icon-fill"/></svg></a></div><small>Customer support via WhatsApp and email.</small></div>
        </div>
        <div className="footer-bottom"><span className="footer-copyright">© {new Date().getFullYear()} RYZORA. All rights reserved.</span><span className="footer-bottom-note">Smart Choice. Better Life.</span></div>
      </div>
    </footer>
  </body></html>;
}
