/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Privacy: no third-party analytics; keep the app self-contained.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          // No other site may show Mirror in a frame and trick a tap.
          { key: "X-Frame-Options", value: "DENY" },
          // A page opened from Mirror, or one that opened it, gets no handle on it.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          // The camera is the only device feature Mirror uses.
          {
            key: "Permissions-Policy",
            value:
              "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
          },
        ],
      },
      {
        // The face shape scan's engine and model, about 7 MB to download. Their
        // addresses carry a version, so a browser can keep them.
        source: "/face/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },
};

export default nextConfig;
