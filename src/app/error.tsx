"use client";

// 화면을 그리다 예상 못 한 오류가 나도 빈 화면 대신 쉬운 안내를 보여 준다.
// 오류 내용(입력·결과가 섞일 수 있음)은 화면에도 로그에도 내보내지 않는다.
import Logo from "@/components/Logo";

// 화면 상태(입력·결과)를 모두 비우도록 새로 불러온다 (router.push는 상태가 남을 수 있음)
// eslint-disable-next-line @next/next/no-location-assign-relative-destination
const goHome = () => window.location.assign("/");

export default function Error({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[390px] flex-col px-[24px] pt-[28px] pb-[24px]">
      <div className="flex h-[48px] items-center gap-[10px]">
        <Logo />
        <span className="text-[22px] font-black tracking-[-0.5px]">멈칫</span>
      </div>
      <h1 className="mt-[40px] mb-0 text-[28px] leading-[1.35] font-black">
        잠시 문제가 생겼어요
      </h1>
      <p className="mt-[14px] mb-0 text-[18px] leading-[1.6] text-sub">
        화면을 보여 드리지 못했어요. 다시 시도하거나 처음 화면으로 돌아가
        주세요. 올리신 내용은 저장되지 않았어요.
      </p>
      <div className="mt-auto flex flex-col gap-[12px] pt-[32px]">
        <button
          type="button"
          onClick={() => retry()}
          className="h-[64px] rounded-[18px] bg-ink text-[20px] font-bold text-white"
        >
          다시 시도
        </button>
        <button
          type="button"
          onClick={goHome}
          className="flex h-[60px] items-center justify-center rounded-[18px] border-2 border-[#D9D4C7] bg-white text-[19px] font-bold text-ink"
        >
          처음으로
        </button>
      </div>
    </main>
  );
}
