/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // sharp's native binary dlopens libvips from a sibling package. Next 16.2's
  // file tracer predates sharp 0.35's layout and leaves that library out of the
  // deployed function, so sharp fails to load on Vercel while working locally.
  // Fixed upstream in Next 16.3 (vercel/next.js#96064); remove this after
  // upgrading.
  outputFileTracingIncludes: {
    "/api/readings/suggest": ["./node_modules/@img/sharp-libvips-linux-*/lib/*.so*"],
  },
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
        ],
      },
    ];
  },
};

export default nextConfig;
