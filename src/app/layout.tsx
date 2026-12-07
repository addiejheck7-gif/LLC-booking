import type { Metadata, Viewport } from "next";
import { site } from "@/config/site";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: `${site.name} | Babysitting, Dog Walking, Plant Care & Kid Pickup`,
  description: site.tagline,
};

export const viewport: Viewport = {
  themeColor: "#c81866",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
