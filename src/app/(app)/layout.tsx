"use client"

import { PlayerProvider } from "@/components/player/PlayerProvider";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <PlayerProvider>{children}</PlayerProvider>
}
