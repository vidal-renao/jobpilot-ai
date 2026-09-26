import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  async redirects() { return [{ source: "/profile/cvs/:path*", destination: "/profile/resumes/:path*", permanent: true }]; },
  experimental: {
    serverActions: {
      bodySizeLimit: "6mb",
    },
  },
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
