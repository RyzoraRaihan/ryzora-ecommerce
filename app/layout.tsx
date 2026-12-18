import type { Metadata } from "next";
import "./globals.css";
import { Header } from "@/components/header";
export const metadata: Metadata = {
  title: "RYZORA — Smart Choice. Better Life.",
  description: "Shop smartphones, gadgets and everyday tech essentials at RYZORA."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><Header />{children}<footer className="footer"><div className="container footer-inner"><b>RYZORA</b><span>Smart Choice. Better Life.</span><span>© {new Date().getFullYear()} RYZORA</span></div></footer></body></html>;
}
