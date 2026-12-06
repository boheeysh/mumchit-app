import type { ReactNode } from "react";
import Link from "next/link";
import TopBar from "../TopBar";
import { PhoneIcon } from "../Icons";
import { WARNING_WORD_LINKS } from "@/lib/guide";

type HomeScreenProps = {
  /** 받은 메시지 입력 칸 (InputPanel) */
  input: ReactNode;
  /** 묻기 칸 (ChatPanel) */
  chat: ReactNode;
};

// 첫 화면: 경고 띠 → 입력 칸 → 묻기 칸 (PC에서는 묻기 칸이 오른쪽)
export default function HomeScreen({ input, chat }: HomeScreenProps) {
  return (
    <>
      <TopBar>
        <Link
          href="/guide"
          className="flex min-h-[48px] shrink-0 items-center rounded-[12px] px-[12px] text-[17px] font-bold whitespace-nowrap text-ink no-underline max-[340px]:text-right max-[340px]:leading-[1.25] max-[340px]:whitespace-normal underline-offset-4 hover:underline"
        >
          사기 수법 안내
        </Link>
      </TopBar>
      <div className="mx-auto w-full max-w-[390px] px-[20px] pt-[20px] pb-[28px] lg:max-w-[1120px] lg:px-[40px] lg:pt-[28px]">
        <div className="flex flex-col gap-[20px] lg:grid lg:grid-cols-[minmax(0,1fr)_440px] lg:items-start lg:gap-x-[32px] lg:gap-y-[20px]">
          <div className="flex flex-col gap-[20px] lg:col-start-1 lg:row-start-1">
            {/* 경고 띠: 가장 먼저 눈에 들어오는 문구 */}
            <div
              role="note"
              className="flex flex-col gap-[6px] rounded-[24px] bg-ink px-[22px] py-[22px] lg:px-[32px] lg:py-[28px]"
            >
              <p className="m-0 text-[32px] leading-[1.25] font-black tracking-[-1px] text-signal lg:text-[44px]">
                원금 보장?
              </p>
              <p className="m-0 text-[32px] leading-[1.25] font-black tracking-[-1px] text-white lg:text-[44px]">
                그런 투자는 없습니다.
              </p>
            </div>

            <div className="flex flex-col gap-[8px] px-[4px]">
              <h1 className="m-0 text-[26px] leading-[1.3] font-black tracking-[-0.8px] lg:text-[30px]">
                보내기 전에, 한 번{" "}
                <span className="bg-[linear-gradient(transparent_58%,#F2B544_58%)]">
                  멈칫.
                </span>
              </h1>
              <p className="m-0 text-[18px] leading-[1.6] text-sub">
                리딩방 초대나 투자 권유 메시지를 보여주시면 사기 신호를
                찾아드릴게요.
              </p>
            </div>

            {input}
          </div>

          <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-stretch">
            {chat}
          </div>

          <div className="flex flex-col gap-[20px] lg:col-start-1 lg:row-start-2">
            <div className="flex flex-col gap-[14px] rounded-[20px] bg-white p-[20px]">
              <p className="m-0 text-[17px] font-bold">
                이런 말을 들으셨다면 꼭 확인하세요
              </p>
              <div className="flex flex-wrap gap-[8px]">
                {WARNING_WORD_LINKS.map((w) => (
                  <Link
                    key={w.word}
                    href={`/guide#${w.slug}`}
                    className="flex min-h-[44px] items-center rounded-[10px] bg-[#FFF1D2] px-[12px] py-[8px] text-[17px] font-medium text-[#6B4300] no-underline"
                  >
                    {`“${w.word}”`}
                  </Link>
                ))}
              </div>
              <Link
                href="/guide"
                className="text-[16px] font-bold text-ink underline underline-offset-4"
              >
                사기 수법 8가지 모두 보기
              </Link>
            </div>

            <a
              href="tel:1332"
              className="flex h-[56px] items-center justify-center gap-[10px] rounded-[16px] bg-[#EDEAE2] text-[18px] font-bold text-ink no-underline"
            >
              <PhoneIcon size={22} color="#1B1F24" />
              바로 상담하기 · 금감원 1332
            </a>
            <p className="m-0 text-center text-[14px] leading-[1.5] text-[#5B6470]">
              멈칫은 위험 신호를 찾아드릴 뿐, 안전을 보증하지 않아요.
              <br />
              올리신 내용은 저장하지 않아요.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
