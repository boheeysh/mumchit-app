// 앱 아이콘 그림: 검정 사각형 안에 노란 세로 막대 두 개(일시정지 기호). 로고(src/components/Logo.tsx)와 같은 모양
import { ImageResponse } from "next/og";

/**
 * @param size 한 변 길이(px)
 * @param rounded 모서리를 둥글게 (브라우저 탭용). 홈 화면 아이콘은 기기가 모양을 잘라 주므로 네모로 둔다
 */
export function appIconResponse(size: number, rounded = false) {
  const barW = Math.round(size * 0.12);
  const barH = Math.round(size * 0.4);
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: Math.round(size * 0.12),
        background: "#1B1F24",
        borderRadius: rounded ? Math.round(size * 0.24) : 0,
      }}
    >
      <div
        style={{
          width: barW,
          height: barH,
          background: "#F2B544",
          borderRadius: Math.round(barW * 0.35),
        }}
      />
      <div
        style={{
          width: barW,
          height: barH,
          background: "#F2B544",
          borderRadius: Math.round(barW * 0.35),
        }}
      />
    </div>,
    { width: size, height: size },
  );
}
