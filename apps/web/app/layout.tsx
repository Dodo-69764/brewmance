import type { Metadata, Viewport } from "next";
import { Overpass } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const overpass = Overpass({ variable: "--font-overpass", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Brewmance",
  description: "AI matchmaking that sets up first dates at local coffee spots.",
};
export const viewport: Viewport = { themeColor: "#f3f7f5" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${overpass.variable} antialiased`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
