import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { InstallSupport } from "@/components/install-support";
import "./globals.css";
import "./experience.css";

const body = localFont({
  src: "./fonts/dm-sans-variable.woff2",
  weight: "400 750",
  variable: "--font-body",
  display: "swap",
});

const headings = localFont({
  src: "./fonts/barlow-semi-condensed-700.woff2",
  weight: "700",
  variable: "--font-headings",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Restaurant GPP",
  description: "Restaurant GPP management dashboard",
};

export const viewport: Viewport = {
  themeColor: "#f3f4ef",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${body.variable} ${headings.variable}`}>
      <body><InstallSupport />{children}</body>
    </html>
  );
}
