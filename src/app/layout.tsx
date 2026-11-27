import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Header } from "@/components/header/header";
import { Toaster } from "@/components/ui/sonner";
import { AnalystLauncher } from "@/components/analyst/launcher";
import { Suspense } from "react";
import "./globals.css";

const geistSans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "CampusFest Growth Center",
  description: "Analytics, campaign management and an AI growth analyst for CampusFest 2025.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <TooltipProvider>
          <Header />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
          <Toaster richColors closeButton />
          <Suspense fallback={null}>
            <AnalystLauncher />
          </Suspense>
        </TooltipProvider>
      </body>
    </html>
  );
}
