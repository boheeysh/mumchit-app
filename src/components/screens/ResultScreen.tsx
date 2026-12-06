"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import StepHeader from "../StepHeader";
import TopBar, { HomeButton } from "../TopBar";
import { BuildingIcon, DocCheckIcon, PhoneIcon } from "../Icons";
import type { AnalysisResult, Fact, ToolName } from "@/lib/analysis";
import { VERDICTS } from "@/lib/verdict";
import { FINE_FALLBACK, FINE_HOME, fineFinancialCompanyUrl } from "@/lib/fine";
import { guideHref, SIMILAR_ADVISORY_NOTE } from "@/lib/guide";
import SimilarAdvisoryNote from "../SimilarAdvisoryNote";
import FamilyShare from "../FamilyShare";
import CallScript from "../CallScript";
import SpeakButton from "../SpeakButton";
import StageTrack from "../StageTrack";
import { resultSpeech } from "@/lib/speech";

const TOOL_TITLE: Record<ToolName, string> = {
  check_listed_stock: "상장 여부",
  check_financial_company: "금융회사 확인",
  check_advisory_firm: "투자자문사 확인",
  get_recent_price: "최근 주가",
  check_crypto_exchange: "가상자산 거래소 확인",
};

const STATUS_CHIP: Record<Fact["status"], string> = {
  found: "bg-[#EDEAE2] text-ink",
  not_found: "bg-[#FFF1D2] text-[#6B4300]",
  error: "bg-[#EDEAE2] text-[#5B6470]",
};

type ResultScreenProps = {
  result: AnalysisResult;
  /** 분석에 보낸 글 (가린 뒤). 전화 대본에 넣을 이름이 원문에 있는지 확인한다 */
  original: string;
  onHome: () => void;
  /** 묻기 칸 (ChatPanel). 휴대폰에서는 결과 아래, PC에서는 오른쪽 */
  chat: ReactNode;
};

export default function ResultScreen({
  result,
  original,
  onHome,
  chat,
}: ResultScreenProps) {
  const { signals, claims, facts } = result;
  // 띠 색은 서버(코드)가 정한 등급을 따른다
  const hasRisk = result.verdict === VERDICTS.RISK_FOUND;
  const companyName = claims.find((c) => c.kind === "company")?.name ?? null;
  const companyChecked = facts.some(
    (f) =>
      f.tool === "check_financial_company" || f.tool === "check_advisory_firm",
  );
  return (
    <>
      <TopBar>
        <HomeButton onClick={onHome} />
      </TopBar>
      <div className="mx-auto w-full max-w-[390px] lg:grid lg:max-w-[1120px] lg:grid-cols-[minmax(0,1fr)_440px] lg:items-start lg:gap-[32px] lg:px-[40px] lg:py-[28px]">
        <div className="flex min-h-[calc(100dvh-64px)] flex-col lg:min-h-0">
          <div
            className={`flex flex-col gap-[14px] px-[24px] py-[28px] text-white lg:rounded-[24px] ${
              hasRisk ? "bg-danger" : "bg-[#5B6470]"
            }`}
          >
            <StepHeader step={3} onDark />
            <div className="flex items-center gap-[14px]">
              <div className="flex h-[56px] w-[56px] shrink-0 items-center justify-center gap-[6px] rounded-[16px] bg-signal">
                <div className="h-[22px] w-[6px] rounded-[2px] bg-ink" />
                <div className="h-[22px] w-[6px] rounded-[2px] bg-ink" />
              </div>
              <div className="flex flex-col gap-[2px] break-keep">
                <span className="text-[30px] font-black tracking-[-0.8px]">
                  {hasRisk
                    ? `위험 신호 ${signals.length}개`
                    : "위험 신호를 찾지 못했어요"}
                </span>
                <span className="text-[18px] font-medium text-[#FFE6DE]">
                  {hasRisk
                    ? "송금 전에 꼭 확인하세요"
                    : "그래도 송금 전에 한 번 더 확인하세요"}
                </span>
              </div>
            </div>
            <SpeakButton
              label="결과 소리로 듣기"
              tone="dark"
              getParts={() => resultSpeech(result)}
            />
          </div>

          <div className="flex flex-col gap-[14px] p-[24px] lg:px-0">
            {hasRisk && result.stage && <StageTrack stage={result.stage} />}
            {hasRisk && (
              <>
                <p className="m-0 text-[17px] font-bold text-sub">
                  이런 말이 사기 수법과 닮았어요
                </p>
                {signals.map((s, i) => (
                  <div
                    key={s.quote}
                    className="flex flex-col gap-[10px] rounded-[18px] bg-white p-[18px]"
                  >
                    <div className="flex items-center gap-[10px]">
                      <span className="flex h-[28px] w-[28px] items-center justify-center rounded-[14px] bg-ink text-[15px] font-black text-signal">
                        {i + 1}
                      </span>
                      <span className="text-[19px] font-black">{s.type}</span>
                    </div>
                    <p className="m-0 text-[18px] leading-[1.6]">
                      <span className="rounded-[4px] bg-[#FFE29A] px-[4px] py-[2px]">
                        {`“${s.quote}”`}
                      </span>
                    </p>
                    <p className="m-0 text-[16px] leading-[1.6] text-sub">
                      {s.explain}
                    </p>
                    <Link
                      href={guideHref(s.type)}
                      className="self-start text-[16px] font-bold text-ink underline underline-offset-4"
                    >
                      이 수법 더 알아보기
                    </Link>
                  </div>
                ))}
                {signals.some(
                  (s) => s.type === SIMILAR_ADVISORY_NOTE.forType,
                ) && <SimilarAdvisoryNote companyName={companyName} />}
              </>
            )}

            {/* 공식 데이터 섹션: 상태·결과·출처·기준일은 서버가 실제 도구 실행 기록으로 만든 값이다.
            도구를 하나도 안 썼으면 숨긴다 */}
            {facts.length > 0 && (
              <>
                <p
                  className={`m-0 text-[17px] font-bold text-sub ${hasRisk ? "mt-[10px]" : ""}`}
                >
                  공식 데이터로 확인했어요
                </p>
                {facts.map((f) => (
                  <div
                    key={`${f.tool}-${f.name}`}
                    className="flex flex-col gap-[10px] rounded-[18px] bg-white p-[18px]"
                  >
                    <div className="flex items-center gap-[10px]">
                      <DocCheckIcon size={24} color="#1B1F24" />
                      <span className="text-[19px] font-black">
                        {TOOL_TITLE[f.tool]} {`‘${f.name}’`}
                      </span>
                    </div>

                    <div className="flex flex-col gap-[2px]">
                      <span className="text-[14px] font-bold text-[#5B6470]">
                        상대의 말
                      </span>
                      <p className="m-0 text-[17px] leading-[1.6] font-bold">
                        {f.claim}
                      </p>
                    </div>

                    <div className="flex flex-col items-start gap-[6px]">
                      <span className="text-[14px] font-bold text-[#5B6470]">
                        확인 결과
                      </span>
                      <span
                        className={`rounded-[10px] px-[12px] py-[6px] text-[17px] font-bold ${STATUS_CHIP[f.status]}`}
                      >
                        {f.statusLabel}
                      </span>
                      {f.result && (
                        <p className="m-0 text-[17px] leading-[1.6]">
                          {f.result}
                        </p>
                      )}
                    </div>

                    <p className="m-0 text-[16px] leading-[1.6] text-sub">
                      {f.explain}
                    </p>

                    {f.links.map((l) => (
                      <a
                        key={l.href}
                        href={l.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-[52px] items-center justify-center rounded-[14px] bg-[#EDEAE2] text-[17px] font-bold text-ink no-underline"
                      >
                        {l.label}
                      </a>
                    ))}
                    {f.links.some((l) => l.href.startsWith(FINE_HOME)) && (
                      <p className="m-0 text-[16px] leading-[1.6] text-sub">
                        {FINE_FALLBACK}
                      </p>
                    )}

                    <p className="m-0 text-[14px] leading-[1.6] text-[#5B6470]">
                      출처: {f.source}
                      {f.basDt && ` (기준일 ${f.basDt})`}
                    </p>
                  </div>
                ))}
              </>
            )}

            {/* 업체 확인: 금융회사·투자자문사 확인 결과가 위에 있으면(파인 링크 포함) 중복이라 숨긴다 */}
            {!companyChecked && (
              <div className="flex flex-col gap-[10px] rounded-[18px] border-2 border-ink bg-white p-[18px]">
                <div className="flex items-center gap-[10px]">
                  <BuildingIcon size={24} color="#1B1F24" />
                  <span className="text-[19px] font-black">업체 확인</span>
                </div>
                <p className="m-0 text-[17px] leading-[1.6]">
                  {companyName ? (
                    <>
                      상대가 내세운 이름은 <b>‘{companyName}’</b>예요. 정식
                      금융회사인지 파인에서 이름으로 직접 조회해 보세요.
                    </>
                  ) : (
                    <>
                      상대가 업체 이름을 말했다면, 정식 금융회사인지 파인에서
                      직접 조회해 보세요.
                    </>
                  )}
                </p>
                <a
                  href={fineFinancialCompanyUrl(companyName)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-[52px] items-center justify-center rounded-[14px] bg-[#EDEAE2] text-[17px] font-bold text-ink no-underline"
                >
                  파인에서 업체 조회하기
                </a>
                <p className="m-0 text-[16px] leading-[1.6] text-sub">
                  {FINE_FALLBACK}
                </p>
              </div>
            )}

            <p className="mt-[10px] mb-0 text-[17px] font-bold text-sub">
              지금 할 수 있는 일
            </p>
            <CallScript result={result} original={original} />
            <a
              href="tel:1332"
              className="flex h-[68px] items-center justify-center gap-[12px] rounded-[18px] bg-ink text-[20px] font-bold text-white no-underline"
            >
              <PhoneIcon size={24} color="#F2B544" />
              금감원 1332에 상담하기
            </a>
            <a
              href="tel:112"
              className="flex h-[60px] items-center justify-center rounded-[16px] border-2 border-[#D9D4C7] bg-white text-[17px] font-bold text-ink no-underline"
            >
              112 신고하기
            </a>

            <FamilyShare signals={signals} />

            <p className="mt-[8px] mb-0 text-center text-[14px] leading-[1.6] text-[#5B6470]">
              멈칫은 사기 수법과 닮은 신호를 찾아드리는 참고 도구예요.
              <br />
              안전을 보증하거나 투자 판단을 드리지 않아요.
            </p>
          </div>
        </div>

        <div className="px-[24px] pb-[28px] lg:self-stretch lg:px-0 lg:pb-0">
          {chat}
        </div>
      </div>
    </>
  );
}
