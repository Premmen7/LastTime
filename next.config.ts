import type { NextConfig } from "next";

import {pipelineId} from "./scripts/recap/build-hash";

const nextConfig: NextConfig = {
  env:{ LASTTIME_PIPELINE_ID:pipelineId() },
  devIndicators: false,
  poweredByHeader: false,
  headers: async () => [{ source: "/admin/:path*", headers: [
    { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "same-origin" },
  ] }],
};

export default nextConfig;
