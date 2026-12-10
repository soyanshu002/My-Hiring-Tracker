import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { AuthGate } from "@/components/AuthGate";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ApplyEasy — Personal Job Application Assistant",
  description:
    "Mobile-first PWA to analyze job descriptions, match your best projects, generate tailored one-page resumes, and track applications.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ApplyEasy",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="light" suppressHydrationWarning>
      <body
        className={`${inter.className} min-h-screen bg-[#f7f7fa] text-[#0f0f12] antialiased dark:bg-[#09090b] dark:text-[#fafafa]`}
      >
        <AppProvider>
          <AuthGate>{children}</AuthGate>
        </AppProvider>
      </body>
    </html>
  );
}
