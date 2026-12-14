import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/components/auth-provider";
import { ApkPromptProvider } from "@/components/apk/apk-prompt-provider";
import { InstallAppHint } from "@/components/apk/install-app-hint";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NETPrep Hub — UGC NET, GATE CS&IT & GATE DS&AI Preparation Platform",
  description:
    "Exam-real CBT mock tests and sectional practice for UGC NET, GATE CS&IT and GATE DS&AI — plus books, notes, cheat sheets, PYQs and progress tracking in one unified platform.",
  keywords: [
    "UGC NET",
    "NET preparation",
    "JRF",
    "Assistant Professor",
    "Paper I",
    "Paper II",
    "GATE CS",
    "GATE IT",
    "GATE DA",
    "GATE Data Science",
    "GATE Artificial Intelligence",
    "CBT mock test",
    "Mock Test",
    "PYQ",
    "NETPrep Hub",
  ],
  authors: [{ name: "NETPrep Hub" }],
  applicationName: "NETPrep Hub",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/logo.svg", type: "image/svg+xml" },
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  openGraph: {
    title: "NETPrep Hub — UGC NET, GATE CS&IT & GATE DS&AI Preparation Platform",
    description:
      "Prepare smarter for UGC NET, GATE CS&IT and GATE DS&AI. Exam-real CBT mock tests, sectional practice, PYQs, notes and analytics in one place.",
    siteName: "NETPrep Hub",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground min-h-screen flex flex-col`}
      >
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <AuthProvider>
            {children}
            <Toaster />
            <SonnerToaster position="top-right" richColors />
            {/* First-visit Android APK prompt. Renders nothing for all
                existing flows until an APK artifact is published. */}
            <ApkPromptProvider />
            {/* Mobile-only PWA install hint (Add to Home Screen path).
                Hidden on desktop and inside the installed app. */}
            <InstallAppHint />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
