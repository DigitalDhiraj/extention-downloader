import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { DownloadProvider } from "@/components/downloads";
import { SiteFooter } from "@/components/site-footer";
import { SITE } from "@/lib/site";
import "./globals.css";

const heading = localFont({
  src: "../../node_modules/@fontsource-variable/funnel-display/files/funnel-display-latin-wght-normal.woff2",
  variable: "--font-heading",
  weight: "300 800",
});
const body = localFont({
  src: "../../node_modules/@fontsource-variable/funnel-sans/files/funnel-sans-latin-wght-normal.woff2",
  variable: "--font-body",
  weight: "300 800",
});
const code = localFont({
  src: "../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--font-code",
  weight: "100 800",
  preload: false,
});

export const metadata: Metadata = {
  title: { default: `${SITE.title} | ${SITE.name}`, template: `%s | ${SITE.name}` },
  description: SITE.description,
  openGraph: { siteName: SITE.name, type: "website", title: SITE.title, description: SITE.description },
};

export const viewport: Viewport = { themeColor: "#bdf0d6" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable} ${code.variable}`}>
      <body className="flex min-h-dvh flex-col bg-white font-sans text-base text-ink antialiased">
        <DownloadProvider>
          {children}
          <SiteFooter />
        </DownloadProvider>
      </body>
    </html>
  );
}
