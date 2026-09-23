import { createMDX } from "fumadocs-mdx/next";

/** @type {import('next').NextConfig} */
const config = {
  async headers() {
    const baseCsp = [
      "default-src 'self'",
      // blob: + jsDelivr: onnxruntime-web (mask tools) imports its wasm loader
      // from jsDelivr, pinned by transformers.js, or from a cached blob URL.
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://cdn.jsdelivr.net https://va.vercel-scripts.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src * blob: data:",
      "font-src 'self' data:",
      "connect-src 'self' https:",
      "worker-src 'self' blob:",
      "media-src 'self' blob: data:",
      "object-src 'none'",
      "base-uri 'self'",
    ];
    const csp = [
      ...baseCsp,
      "frame-ancestors 'none'",
    ].join("; ");
    const embedCsp = baseCsp.join("; ");

    const sharedHeaders = [
      { key: "Content-Security-Policy", value: csp },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];

    return [
      {
        source: "/:path((?!embed(?:/|$)).*)",
        headers: sharedHeaders,
      },
      {
        source: "/embed/:path*",
        headers: [
          { key: "Content-Security-Policy", value: embedCsp },
          ...sharedHeaders.filter((header) => (
            header.key !== "Content-Security-Policy" && header.key !== "X-Frame-Options"
          )),
        ],
      },
    ];
  },
};

const withMDX = createMDX();

export default withMDX(config);
