// 휴대폰 홈 화면에 앱처럼 설치(PWA)하기 위한 정보
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "멈칫 - 송금 전에 한 번 멈추세요",
    short_name: "멈칫",
    description:
      "받은 투자 권유 메시지를 올리면 투자사기 신호를 근거 문장과 함께 찾아 드립니다.",
    lang: "ko",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F7F5F0",
    theme_color: "#F7F5F0",
    icons: [
      {
        src: "/app-icon/192",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/app-icon/512",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/app-icon/512",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
