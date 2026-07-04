import type { NextConfig } from "next";

// Local: http://localhost:6000
// Production (Vercel): set API_URL in Vercel env, or fall back to the server IP.
const API_URL =
  process.env.API_URL ??
  (process.env.NODE_ENV === "development"
    ? "http://localhost:6000"
    : "http://185.182.9.99:6000");

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${API_URL}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
