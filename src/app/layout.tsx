import type { Metadata, Viewport } from "next";
import { Archivo, Literata } from "next/font/google";
import Link from "next/link";
import { Help } from "./help";
import { Logo } from "./ui";
import "./globals.css";

// Next downloads both at build time and serves them from this site.
const sans = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--sans", display: "swap" });
const serif = Literata({ subsets: ["latin", "latin-ext"], axes: ["opsz"], variable: "--serif", display: "swap" });
export const viewport: Viewport = { themeColor: "#0f1b22" };
export const metadata: Metadata = {
  title: { default: "LastTime — Spoiler-safe TV and film recaps", template: "%s · LastTime" },
  description: "Catch up on your show or film series, through the last one you watched.",
  icons: { icon: "/rewind.svg" },
};
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="en" className={sans.variable+" "+serif.variable}><body>
    <header><div className="wrap bar"><Logo/><nav><Help/><Link href="/credits">Credits</Link></nav></div></header>
    <main className="wrap">{children}</main>
    <footer className="wrap site-footer"><Link href="/about">About LastTime</Link><Link href="/credits">Credits</Link></footer>
  </body></html>;
}
