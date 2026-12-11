"use client"

import { PlayerProvider } from "@/components/player/PlayerProvider";
import Link from "next/link";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <div className="flex flex-col h-screen overflow-hidden">
    <header className="w-full py-2 shrink-0">
      <Link href="/" className="flex items-center gap-1 mx-4">
        <img src="/navidrome-logo-nav.png" alt="Navidrome Icon" />
        <span className="text-xl font-bold">Navidrome</span>
      </Link>
    </header>
    <PlayerProvider>{children}</PlayerProvider>
  </div>
}
