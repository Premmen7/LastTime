import type { NextConfig } from "next";

import {pipelineId} from "./scripts/recap/build-hash";

const nextConfig: NextConfig = {
  env:{ LASTTIME_PIPELINE_ID:pipelineId() },
  devIndicators: false,
  poweredByHeader: false,
};

export default nextConfig;
