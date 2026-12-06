import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";
import { BackIcon, PhoneIcon } from "@/components/Icons";
import { GUIDE_ITEMS, SIMILAR_ADVISORY_NOTE } from "@/lib/guide";
import { FINE_FALLBACK } from "@/lib/fine";
import SimilarAdvisoryNote from "@/components/SimilarAdvisoryNote";

export const metadata: Metadata = {
  title: "사기 수법 안내 - 멈칫",
  description:
    "투자 권유 메시지에서 자주 보이는 사기 수법 8가지와 실제 금융감독원 경보 문구를 안내합니다.",
};

// 고정 글만 보여 주는 안내 페이지. AI를 부르지 않는다.
export default function GuidePage() {
  return (
    <div className="mx-auto w-full max-w-[390px] px-[20px] pt-[20px] pb-[40px] lg:max-w-[880px] lg:px-[40px] lg:pt-[28px]">
      <header className="flex h-[48px] items-center justify-between">
        <Link
          href="/"
          className="flex min-h-[44px] items-center gap-[6px] pr-[8px] text-[17px] font-bold text-ink no-underline"
        >
          <BackIcon size={24} color="#1B1F24" strokeWidth={2.2} />
          처음으로
        </Link>
        <div className="flex items-center gap-[8px]">
          <Logo />
          <span className="text-[20px] font-black tracking-[-0.5px]">멈칫</span>
        </div>
      </header>

      <h1 className="mt-[20px] mb-0 text-[30px] leading-[1.3] font-black tracking-[-0.8px] lg:text-[36px]">
        이런 말이 나오면
        <br />
        일단 멈추세요
      </h1>
      <p className="mt-[10px] mb-0 text-[18px] leading-[1.6] text-sub">
        투자 권유 메시지에서 자주 보이는 사기 수법 8가지예요. 예시는 금융감독원
        경보에 실린 실제 사기 문구예요.
      </p>

      <nav
        aria-label="수법 목록"
        className="mt-[20px] flex flex-wrap gap-[8px]"
      >
        {GUIDE_ITEMS.map((g, i) => (
          <a
            key={g.slug}
            href={`#${g.slug}`}
            className="flex min-h-[44px] items-center rounded-[12px] bg-white px-[12px] py-[8px] text-[16px] font-bold text-ink no-underline shadow-[0_2px_0_#E4DFD3]"
          >
            {i + 1}. {g.type}
          </a>
        ))}
      </nav>

      <div className="mt-[24px] grid gap-[16px] lg:grid-cols-2">
        {GUIDE_ITEMS.map((g, i) => (
          <section
            key={g.slug}
            id={g.slug}
            aria-labelledby={`${g.slug}-title`}
            className="flex scroll-mt-[16px] flex-col gap-[12px] rounded-[22px] bg-white p-[20px] shadow-[0_2px_0_#E4DFD3] target:outline-[3px] target:outline-signal target:outline-solid"
          >
            <div className="flex items-center gap-[10px]">
              <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[16px] bg-ink text-[16px] font-black text-signal">
                {i + 1}
              </span>
              <h2
                id={`${g.slug}-title`}
                className="m-0 text-[21px] leading-[1.35] font-black tracking-[-0.4px]"
              >
                {g.type}
              </h2>
            </div>
            <p className="m-0 text-[18px] leading-[1.5] font-bold">
              {g.summary}
            </p>
            <p className="m-0 text-[17px] leading-[1.7] text-sub">
              {g.explain}
            </p>

            <div className="flex flex-col gap-[8px] rounded-[16px] bg-[#FFF1D2] p-[14px]">
              <span className="text-[15px] font-bold text-[#6B4300]">
                실제 사기 문구
              </span>
              <ul className="m-0 flex list-none flex-col gap-[10px] p-0">
                {g.examples.map((e) => (
                  <li key={e.text} className="flex flex-col gap-[2px]">
                    <span className="text-[17px] leading-[1.6] font-bold break-keep text-[#4A2F00]">
                      {`“${e.text}”`}
                    </span>
                    <span className="text-[14px] text-[#6B4300]">
                      출처: {e.source}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="m-0 flex gap-[8px] text-[17px] leading-[1.6] font-bold">
              <span aria-hidden="true" className="text-danger">
                ▶
              </span>
              <span>{g.todo}</span>
            </p>
            {g.type === SIMILAR_ADVISORY_NOTE.forType && (
              <SimilarAdvisoryNote />
            )}
          </section>
        ))}
      </div>

      <section
        aria-labelledby="sent-title"
        className="mt-[24px] flex flex-col gap-[12px] rounded-[22px] bg-ink p-[22px] text-white"
      >
        <h2
          id="sent-title"
          className="m-0 text-[24px] leading-[1.35] font-black text-signal"
        >
          이미 돈을 보냈다면
        </h2>
        <ol className="m-0 flex flex-col gap-[8px] pl-[22px] text-[18px] leading-[1.6]">
          <li>경찰 112에 전화해 투자사기 피해를 신고하세요.</li>
          <li>
            돈을 보낸 은행 고객센터에 전화해 피해 사실을 알리고, 지급정지가
            되는지 물어보세요.
          </li>
          <li>금융감독원 1332에서 피해 상담을 받으세요.</li>
        </ol>
        <p className="m-0 text-[16px] leading-[1.6] text-[#E6E1D6]">
          ‘돈을 돌려주겠다’, ‘수수료만 내면 환불된다’는 연락에는 더 보내지
          마세요.
        </p>
        <div className="grid grid-cols-2 gap-[10px]">
          <a
            href="tel:112"
            className="flex h-[60px] items-center justify-center rounded-[16px] bg-white text-[18px] font-bold text-ink no-underline"
          >
            112 신고
          </a>
          <a
            href="tel:1332"
            className="flex h-[60px] items-center justify-center gap-[8px] rounded-[16px] bg-signal text-[18px] font-bold text-ink no-underline"
          >
            <PhoneIcon size={22} color="#1B1F24" />
            금감원 1332
          </a>
        </div>
      </section>

      <section
        aria-labelledby="fine-title"
        className="mt-[16px] flex flex-col gap-[10px] rounded-[22px] bg-white p-[20px] shadow-[0_2px_0_#E4DFD3]"
      >
        <h2
          id="fine-title"
          className="m-0 text-[21px] leading-[1.35] font-black"
        >
          정식 금융회사인지 확인하는 법
        </h2>
        <p className="m-0 text-[17px] leading-[1.7] text-sub">
          금융감독원 ‘파인’의 제도권 금융회사 조회에서 상대가 말한 업체 이름을
          검색해 보세요. 목록에서 확인되지 않으면 송금하지 말고 1332에
          물어보세요.
        </p>
        <a
          href="https://fine.fss.or.kr"
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-[56px] items-center justify-center rounded-[16px] bg-[#EDEAE2] text-[18px] font-bold text-ink no-underline"
        >
          파인 바로가기
        </a>
        <p className="m-0 text-[16px] leading-[1.6] text-sub">
          {FINE_FALLBACK}
        </p>
      </section>

      <Link
        href="/"
        className="mt-[24px] flex h-[64px] items-center justify-center rounded-[18px] bg-ink text-[20px] font-bold text-white no-underline"
      >
        받은 메시지 확인하러 가기
      </Link>

      <p className="mt-[16px] mb-0 text-center text-[14px] leading-[1.6] text-[#5B6470]">
        멈칫은 위험 신호를 찾아드릴 뿐, 안전을 보증하지 않아요.
      </p>
    </div>
  );
}
