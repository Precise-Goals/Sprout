import type { Metadata, Viewport } from "next";
import { Fraunces, Instrument_Sans, Geist_Mono } from "next/font/google";
import "./globals.css";
import ClientRoot from "@/components/ClientRoot";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["SOFT", "WONK", "opsz"],
  style: ["normal", "italic"],
  display: "swap",
});

const instrument = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

const description =
  "Sprout combines weather forecasts, soil data and satellite crop health to recommend crops and plan irrigation — with an AI assistant you can type or talk to.";

export const metadata: Metadata = {
  title: {
    default: "Sprout – Data-driven crop & irrigation planning",
    template: "%s · Sprout",
  },
  description,
  keywords: [
    "agriculture",
    "crop recommendation",
    "irrigation",
    "soil health",
    "weather forecast",
    "NDVI",
    "AI farming",
  ],
  applicationName: "Sprout",
  metadataBase: new URL(siteUrl),
  openGraph: {
    title: "Sprout – Data-driven crop & irrigation planning",
    description,
    url: siteUrl,
    siteName: "Sprout",
    images: [
      {
        url: "https://i.postimg.cc/NFQrXmyk/Screenshot-2025-09-25-105612.png",
        width: 1200,
        height: 630,
        alt: "Sprout app preview",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Sprout – Data-driven crop & irrigation planning",
    description,
    images: ["https://i.postimg.cc/NFQrXmyk/Screenshot-2025-09-25-105612.png"],
  },
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#f2ecdc",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body
        className={`${fraunces.variable} ${instrument.variable} ${geistMono.variable}`}
      >
        <ClientRoot>{children}</ClientRoot>
      </body>
    </html>
  );
}
