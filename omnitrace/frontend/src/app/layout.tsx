import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "HeimDall – OSINT Investigation Platform",
  description: "Search, investigate, and understand digital identities. Built for legal and ethical research.",
};

import CaseSidebar from "@/components/CaseSidebar";
import AuthModal from "@/components/AuthModal";
import NavbarAuth from "@/components/NavbarAuth";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {

  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} min-h-screen flex bg-background text-foreground antialiased overflow-hidden`}>
        
        <CaseSidebar />
        <AuthModal />

        <div className="flex-1 flex flex-col h-screen overflow-y-auto relative">
          {/* Legal Banner */}
          <div className="bg-amber-500/10 border-b border-amber-500/20 text-amber-400 text-center py-2 text-xs font-medium tracking-wide flex items-center justify-center gap-2 flex-shrink-0">
            <span>⚖️</span>
            <span>This tool is for <strong>legal, ethical, and authorized</strong> research only. Misuse is prohibited.</span>
          </div>

          {/* Navbar */}
          <nav className="border-b border-border/60 px-6 py-4 flex items-center justify-between bg-card/80 backdrop-blur-sm sticky top-0 z-50 flex-shrink-0">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="w-9 h-9 bg-primary rounded-lg flex items-center justify-center font-bold text-lg text-primary-foreground shadow-lg glow-blue transition-all group-hover:scale-110">
                H
              </div>
              <div className="flex flex-col leading-none">
                <span className="font-bold text-lg tracking-tight">HeimDall</span>
                <span className="text-[10px] text-muted-foreground tracking-widest uppercase">OSINT Platform</span>
              </div>
            </Link>

            <div className="flex items-center gap-1">
              <Link
                href="/"
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
              >
                🔍 <span>New Search</span>
              </Link>
              <Link
                href="/cases"
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
              >
                📁 <span>Cases</span>
              </Link>
              <Link
                href="/dashboard"
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
              >
                📋 <span>History</span>
              </Link>
              <Link
                href="/bulk"
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
              >
                🗃️ <span>Bulk Upload</span>
              </Link>
              <Link
                href="/watchlist"
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
              >
                ⏰ <span>Watchlist</span>
              </Link>
              <div className="w-px h-5 bg-border mx-1" />
              <NavbarAuth />
            </div>
          </nav>

          <main className="flex-1 flex flex-col">
            {children}
          </main>

          {/* Footer */}
          <footer className="border-t border-border/40 py-4 px-6 text-center text-xs text-muted-foreground flex-shrink-0">
            HeimDall OSINT Platform — All investigations are logged. Use responsibly.
          </footer>
        </div>
      </body>
    </html>
  );
}
