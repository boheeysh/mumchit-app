import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 개발 서버(npm run dev)를 같은 와이파이의 휴대폰에서 열 때(http://192.168.x.x:3000)
  // 개발용 자바스크립트가 막히지 않게 허락한다. 배포(프로덕션)에는 영향이 없다.
  allowedDevOrigins: ["192.168.*.*"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
