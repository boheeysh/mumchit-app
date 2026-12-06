import type { ReactNode } from "react";
import Logo from "./Logo";
import { BackIcon } from "./Icons";

// 모든 화면 맨 위에 붙어 있는 줄: 왼쪽 로고, 오른쪽 버튼 하나 (휴대폰·PC 모두 스크롤해도 고정)
// 아주 좁은 화면(글자 200% 확대)에서는 로고 옆 '멈칫' 글자를 숨기고 오른쪽 글은 두 줄로 접힌다
// 높이를 바꾸면 ChatPanel의 붙는 위치(TOP_BAR 아래)와 globals.css의 scroll-padding-top도 함께 바꾼다
export default function TopBar({ children }: { children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E4E0D6] bg-paper">
      <div className="mx-auto flex h-[64px] w-full max-w-[390px] items-center justify-between gap-[8px] px-[20px] max-[340px]:px-[12px] lg:max-w-[1120px] lg:px-[40px]">
        <div className="flex shrink-0 items-center gap-[10px]">
          <Logo />
          {/* 글자를 크게 키운 아주 좁은 화면에서는 로고만 (오른쪽 버튼 자리를 먼저 지킨다) */}
          <span className="text-[22px] font-black tracking-[-0.5px] max-[340px]:sr-only">
            멈칫
          </span>
        </div>
        {children}
      </div>
    </header>
  );
}

/** '처음으로' 버튼 모양 (button·Link 공용) */
export const HOME_BUTTON_CLASS =
  "flex h-[48px] shrink-0 items-center gap-[4px] whitespace-nowrap rounded-[12px] border-2 border-[#D9D4C7] bg-white pr-[14px] pl-[8px] text-[17px] font-bold text-ink no-underline";

export function HomeButtonContent() {
  return (
    <>
      <BackIcon size={22} color="#1B1F24" strokeWidth={2.4} />
      처음으로
    </>
  );
}

export function HomeButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={HOME_BUTTON_CLASS}>
      <HomeButtonContent />
    </button>
  );
}
