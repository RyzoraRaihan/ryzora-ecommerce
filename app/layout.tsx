import type { Metadata } from "next";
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
  return <html lang="en"><body><Header />{children}<footer className="footer"><div className="container footer-inner"><b>RYZORA</b><span>Smart Choice. Better Life.</span><span>© {new Date().getFullYear()} RYZORA</span></div></footer></body></html>;
}
