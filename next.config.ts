import type { NextConfig } from "next";

function parseAllowedDevOrigins(): string[] | undefined {
  const raw = process.env.ALLOWED_DEV_ORIGINS;
  if (!raw) return undefined;
  const origins = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return origins.length ? origins : undefined;
}

const nextConfig: NextConfig = {
  // For ngrok / cross-origin dev testing. Example:
  // ALLOWED_DEV_ORIGINS=https://xxxx.ngrok-free.app
  allowedDevOrigins: parseAllowedDevOrigins(),
};

export default nextConfig;
