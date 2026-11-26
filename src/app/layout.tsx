import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const geistSans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "CampusFest Growth Center",
  description: "Analytics, campaign management and an AI growth analyst for CampusFest 2025.",
};

// Navigation for the pages planned in the build brief. Pages that don't exist
// yet show Next.js's 404 until their milestone lands.
const NAV = [
  { href: "/", label: "Measure" },
  { href: "/campaigns", label: "Diagnose" },
  { href: "/decide", label: "Decide" },
  { href: "/manage", label: "Manage" },
  { href: "/analyst", label: "AI Analyst" },
  { href: "/data", label: "Data" },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <TooltipProvider>
          <header className="border-b">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-6 px-4 py-3">
              <span className="font-semibold">CampusFest Growth Center</span>
              <nav aria-label="Main" className="flex flex-wrap gap-4 text-sm">
                {NAV.map((item) => (
                  <Link key={item.href} href={item.href} className="text-muted-foreground hover:text-foreground">
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>
          </header>
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
        </TooltipProvider>
      </body>
    </html>
  );
}
