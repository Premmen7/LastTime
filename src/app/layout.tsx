import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import { Help } from "./help";
import { Logo } from "./ui";
import "./globals.css";

const geist = localFont({
  src: "../../node_modules/next/dist/next-devtools/server/font/geist-latin.woff2",
  weight: "100 900", display: "swap",
});
export const metadata: Metadata = {
  title: { default: "LastTime — Spoiler-safe TV recaps", template: "%s · LastTime" },
  description: "Catch up on your show through the last episode you watched.",
  icons: { icon: "/rewind.svg" },
};
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body className={geist.className}>
    <header><div className="wrap bar"><Logo/><nav><Help/><Link href="/credits">Credits</Link></nav></div></header>
    <main className="wrap">{children}</main>
    <footer className="wrap site-footer"><Link href="/about">About LastTime</Link><Link href="/credits">Credits</Link></footer>
  </body></html>;
}
