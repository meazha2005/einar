import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "ztoitech.com",
        port: "",
        pathname: "/einar/**",
      },
      {
        protocol: "https",
        hostname: "www.ztoitech.com",
        port: "",
        pathname: "/einar/**",
      },
    ],
  },
};

export default nextConfig;
