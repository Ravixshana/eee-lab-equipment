/** @type {import('next').NextConfig} */
const nextConfig = {
  // Small self-contained server output, used by the Dockerfile.
  output: "standalone",
  eslint: { ignoreDuringBuilds: true },
  // Photos, videos and evidence files go straight from the browser to Supabase
  // Storage, so no large request bodies pass through this server.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // The QR scanner needs the camera; nothing else needs sensors.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      // Supabase Storage public URLs, e.g. https://<project>.supabase.co/storage/v1/object/public/...
      { protocol: "https", hostname: "**.supabase.co" },
    ],
  },
};

export default nextConfig;
