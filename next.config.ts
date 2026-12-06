import type { NextConfig } from "next";

const LOCAL_DEV_ORIGINS = ["localhost", "127.0.0.1"];

/**
 * Extra dev hosts (no scheme), comma-separated via UCHI_DEV_ORIGINS.
 * Kept out of the repo so a home LAN address is never committed.
 */
function extraDevOrigins(): string[] {
  const raw = process.env.UCHI_DEV_ORIGINS ?? "";
  const seen = new Set<string>(LOCAL_DEV_ORIGINS);
  const origins: string[] = [];
  for (const part of raw.split(",")) {
    const origin = part.trim();
    if (!origin || seen.has(origin)) continue;
    seen.add(origin);
    origins.push(origin);
  }
  return origins;
}

const devOrigins = [...LOCAL_DEV_ORIGINS, ...extraDevOrigins()];

const nextConfig: NextConfig = {
  // Isolated verify harness can set UCHI_VERIFY_DIST_DIR so `next dev` on :3017
  // does not fight the everyday :3000 lock under `.next/dev/lock`.
  ...(process.env.UCHI_VERIFY_DIST_DIR
    ? { distDir: process.env.UCHI_VERIFY_DIST_DIR }
    : {}),
  // Phone on the same LAN: set UCHI_DEV_ORIGINS to that host.
  allowedDevOrigins: devOrigins,
  experimental: {
    serverActions: {
      bodySizeLimit: "4mb",
      allowedOrigins: devOrigins,
    },
  },
};

export default nextConfig;
