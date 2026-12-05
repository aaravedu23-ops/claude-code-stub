import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata } from "next";
import { Newsreader, Schibsted_Grotesk } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const display = Newsreader({
  variable: "--font-display",
  subsets: ["latin"],
  axes: ["opsz"],
  style: ["normal", "italic"],
});

const body = Schibsted_Grotesk({
  variable: "--font-body",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://olympasone.com"),
  title: { default: "Stub: free receipt scanner and expense tracker", template: "%s · Stub" },
  description:
    "Scan receipts, import bank statements (PDF, CSV or Excel) and track returns. Stub sorts every purchase into categories and shows where your money went each month. Free to start.",
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Stub",
    title: "Stub: every receipt, sorted",
    description: "Scan receipts and import bank statements. Stub sorts your spending and gives you a monthly read on it.",
  },
  // Google Search Console's "HTML tag" check. Set GOOGLE_SITE_VERIFICATION on Vercel to the code it gives you.
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster position="bottom-center" />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
