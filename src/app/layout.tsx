import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// 나눔바른고딕 (네이버, SIL OFL 1.1). 자주 쓰는 한글 2,350자 + 영문·숫자·기호만 남겨 줄인 파일.
// 굵기는 보통(400)과 굵게(700) 두 가지뿐이라 500은 보통, 900은 굵게로 보인다.
const nanumBarunGothic = localFont({
  src: [
    {
      path: "./fonts/NanumBarunGothic-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/NanumBarunGothic-Bold.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-nanum-barun",
  display: "swap",
});

export const metadata: Metadata = {
  title: "멈칫 - 송금 전에 한 번 멈추세요",
  description:
    "받은 투자 권유 메시지를 올리면 투자사기 신호를 근거 문장과 함께 찾아 드립니다.",
  // 아이폰 '홈 화면에 추가'로 설치했을 때 앱처럼 전체 화면으로 열리게
  appleWebApp: { capable: true, title: "멈칫", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F7F5F0",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${nanumBarunGothic.variable} h-full`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
