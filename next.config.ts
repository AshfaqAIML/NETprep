import type { NextConfig } from "next";

/**
 * CS Prep Next.js configuration.
 *
 * Prompt 19 security headers:
 *   - X-Content-Type-Options: nosniff — blocks MIME-type sniffing.
 *   - Referrer-Policy: strict-origin-when-cross-origin — no full URLs leak
 *     to third parties.
 *   - Permissions-Policy — the CBT runner needs no camera, microphone,
 *     geolocation or similar capability.
 * Frame policy — the application may only be framed by itself (CSP
 *   frame-ancestors, honoured by every modern browser and composable);
 *   the portable /embed/cbt workspace may additionally be framed by the
 *   hosts configured in CBT_EMBED_ALLOWED_ORIGINS. When the env is unset
 *   the embed page stays same-origin-only.
 *   - poweredByHeader: false — no framework banner.
 *
 * HSTS is left to the hosting proxy (Vercel sends it automatically for
 * HTTPS deployments) so local HTTP development is unaffected.
 */

const embedFrameAncestors = (process.env.CBT_EMBED_ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0)
  .map((origin) => `'${origin}'`)
  .join(" ");

const embedCsp = embedFrameAncestors
  ? `frame-ancestors 'self' ${embedFrameAncestors}`
  : "frame-ancestors 'self'";

const nextConfig: NextConfig = {
  output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  poweredByHeader: false,
  // Prisma must stay external to the bundlers (dev + build) or the
  // generated client cannot be resolved at runtime.
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
  async headers() {
    return [
      {
        source: "/embed/cbt/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy", value: embedCsp },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
