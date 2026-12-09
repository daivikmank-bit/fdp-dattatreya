import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, VT323 } from "next/font/google";
import "./globals.css";

const pixel = VT323({ variable: "--font-pixel", subsets: ["latin"], weight: "400" });
const plex = IBM_Plex_Mono({ variable: "--font-plex", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "AI Quest 2026",
  description: "Human + AI Collaboration Challenge. Five rounds, one dive. Think like a human, work with AI, excel together.",
};

export const viewport: Viewport = { themeColor: "#050A14", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${pixel.variable} ${plex.variable} h-full`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
