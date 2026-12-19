import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Remotion's bundler/renderer spawn Chrome + ffmpeg and use native binaries,
  // so they must stay as plain Node requires instead of being bundled by Next.
  serverExternalPackages: [
    "@remotion/bundler",
    "@remotion/renderer",
    "@remotion/cli",
    "esbuild",
    "youtube-transcript",
  ],
  outputFileTracingExcludes: {
    "*": ["out/**", ".data/**"],
  },
};

export default nextConfig;
