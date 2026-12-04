import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LN Music",
  description: "Navidrome Music Client - In Development",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
