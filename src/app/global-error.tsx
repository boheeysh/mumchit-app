"use client";

// 맨 바깥(레이아웃)에서 오류가 나면 이 화면이 대신 뜬다. 전역 CSS가 없으므로 스타일을 직접 넣는다.
// 화면 상태(입력·결과)를 모두 비우도록 새로 불러온다 (router.push는 상태가 남을 수 있음)
// eslint-disable-next-line @next/next/no-location-assign-relative-destination
const goHome = () => window.location.assign("/");

export default function GlobalError() {
  return (
    <html lang="ko">
      <body
        style={{
          margin: 0,
          background: "#F7F5F0",
          color: "#1B1F24",
          fontFamily: "'Noto Sans KR', system-ui, sans-serif",
          fontSize: 17,
        }}
      >
        <title>멈칫 - 잠시 문제가 생겼어요</title>
        <main
          style={{
            maxWidth: 390,
            margin: "0 auto",
            padding: "28px 24px",
            minHeight: "100dvh",
            boxSizing: "border-box",
          }}
        >
          <h1
            style={{
              fontSize: 28,
              fontWeight: 900,
              lineHeight: 1.35,
              marginTop: 40,
            }}
          >
            잠시 문제가 생겼어요
          </h1>
          <p style={{ fontSize: 18, lineHeight: 1.6, color: "#444B54" }}>
            화면을 보여 드리지 못했어요. 처음 화면으로 돌아가 다시 시도해
            주세요. 올리신 내용은 저장되지 않았어요.
          </p>
          <button
            type="button"
            onClick={goHome}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              height: 64,
              marginTop: 32,
              borderRadius: 18,
              background: "#1B1F24",
              color: "#fff",
              fontSize: 20,
              fontWeight: 700,
              border: 0,
              width: "100%",
              cursor: "pointer",
            }}
          >
            처음으로
          </button>
        </main>
      </body>
    </html>
  );
}
