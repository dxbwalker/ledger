import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import "./globals.css";
import Link from "next/link";

const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Ledger — AP Agent",
  description: "Accounts-payable agent with Specter ground truth",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={`${mono.variable} font-mono bg-zinc-950 text-zinc-100 min-h-screen`}>
        <header className="border-b border-zinc-800 px-6 py-3 flex items-center gap-6">
          <span className="text-zinc-100 font-semibold tracking-tight text-lg">⬡ Ledger</span>
          <span className="text-zinc-500 text-xs">AP Agent · Money Movement · Cursor Hack 2026</span>
          <nav className="ml-auto flex gap-4 text-sm">
            <Link href="/" className="text-zinc-400 hover:text-zinc-100 transition-colors">Inbox</Link>
            <Link href="/decisions" className="text-zinc-400 hover:text-zinc-100 transition-colors">Decisions</Link>
            <Link href="/review" className="text-zinc-400 hover:text-zinc-100 transition-colors">Review Queue</Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
