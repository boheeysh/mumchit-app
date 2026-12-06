/** 둥근 검정 사각형 안에 노란 세로 막대 두 개(일시정지 기호). 치수는 docs/design/01-초기화면.html 기준 */
export default function Logo() {
  return (
    <div
      role="img"
      aria-label="멈칫 로고"
      className="flex h-[36px] w-[36px] items-center justify-center gap-[5px] rounded-[10px] bg-ink"
    >
      <div className="h-[16px] w-[5px] rounded-[2px] bg-signal" />
      <div className="h-[16px] w-[5px] rounded-[2px] bg-signal" />
    </div>
  );
}
