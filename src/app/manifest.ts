import type { MetadataRoute } from "next";

/**
 * PWA manifest — served at /manifest.webmanifest.
 * Makes NETPrep Hub installable (Add to Home Screen / standalone app shell)
 * and provides the metadata Android APK wrappers (TWA/WebView) expect.
 * Additive only: no existing route or behavior is changed.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NETPrep Hub — UGC NET, GATE CS&IT & GATE DS&AI Preparation Platform",
    short_name: "NETPrep",
    description:
      "Exam-real CBT mock tests and sectional practice for UGC NET, GATE CS&IT and GATE DS&AI — plus books, notes, cheat sheets, PYQs and progress tracking in one unified platform.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#059669",
    orientation: "portrait",
    categories: ["books", "education"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
