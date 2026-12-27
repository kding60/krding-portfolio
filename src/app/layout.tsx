import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Hanken_Grotesk, Italianno } from "next/font/google";
import "./globals.css";

// Not on the first screen, so it must not hold up what is
const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-display",
  preload: false,
  display: "swap",
});

// Only for the name, as a signature
const signature = Italianno({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-signature",
  display: "swap",
});

const sans = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const title = "Kevin Ding, Software Engineer";
const description =
  "Software engineer at Amazon Prime Video. Maker of Kibako, MacPulse, StressAlpha and PokéBastion TD.";

export const metadata: Metadata = {
  metadataBase: new URL("https://krding.com"),
  title,
  description,
  openGraph: { title, description, url: "/", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = { themeColor: "#060a13" };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${display.variable} ${signature.variable} ${sans.variable}`}>
      <body className="bg-ground text-ink font-sans antialiased selection:bg-lantern selection:text-ground">
        {children}
      </body>
    </html>
  );
}
