import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://foodstagram.example.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Foodstagram",
    template: "%s | Foodstagram",
  },
  description:
    "Foodstagram is a social recipe app where creators share food photos, tutorials, and cooking videos.",
  applicationName: "Foodstagram",
  keywords: [
    "recipes",
    "food social app",
    "cooking videos",
    "food creator platform",
    "foodstagram",
  ],
  alternates: {
    canonical: "/foodstagram",
  },
  openGraph: {
    title: "Foodstagram",
    description:
      "Share recipes, post cooking tutorials, and discover food creators.",
    url: "/foodstagram",
    siteName: "Foodstagram",
    images: [
      {
        url: "/globe.svg",
        width: 1200,
        height: 630,
        alt: "Foodstagram social recipe platform",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Foodstagram",
    description:
      "Post recipes and cooking tutorials in a social food creator app.",
    images: ["/globe.svg"],
  },
  appleWebApp: {
    capable: true,
    title: "Foodstagram",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/globe.svg",
    apple: "/globe.svg",
    shortcut: "/globe.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
