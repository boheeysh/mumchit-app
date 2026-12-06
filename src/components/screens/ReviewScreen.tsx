import { useRef } from "react";
import ScrollableTextarea from "../ScrollableTextarea";
import StepHeader from "../StepHeader";
import TopBar, { HomeButton } from "../TopBar";
import { LockIcon } from "../Icons";
import type { AnalyzeStep } from "@/lib/analysis";
import { STEP_LABELS } from "@/lib/analyzeClient";

type ReviewScreenProps = {
  text: string;
  onTextChange: (text: string) => void;
  onBack: () => void;
  onConfirm: () => void;
  loading: boolean;
  /** 지금 실행 중인 단계 (기다리는 동안 문구로 보여준다) */
  progress?: AnalyzeStep | null;
  /** 오류 안내 문장. 있으면 팁 카드 대신 보여주고 버튼은 '다시 시도'가 된다 */
  error: string | null;
};

export default function ReviewScreen({
  text,
  onTextChange,
  onBack,
  onConfirm,
  loading,
  progress,
  error,
}: ReviewScreenProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const startEditing = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  };

  return (
    <>
      <TopBar>
        <HomeButton onClick={onBack} />
      </TopBar>
      <div className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-[390px] flex-col px-[24px] pt-[20px] pb-[24px] lg:max-w-[640px] lg:pt-[32px]">
        <StepHeader step={2} />

        <h1 className="mt-[16px] text-[28px] leading-[1.35] font-black tracking-[-0.8px]">
          이렇게 읽었어요.
          <br />
          맞나요?
        </h1>
        <p className="mt-[10px] text-[17px] leading-[1.6] text-sub">
          틀린 글자가 있으면 눌러서 고쳐주세요.
        </p>

        <label htmlFor="readText" className="sr-only">
          읽은 내용
        </label>
        <div className="mt-[16px]">
          <ScrollableTextarea
            id="readText"
            ref={textareaRef}
            height={300}
            value={text}
            readOnly={loading}
            onChange={(e) => onTextChange(e.target.value)}
            className="rounded-[16px] border-2 border-[#D9D4C7] bg-white p-[16px] text-[17px] leading-[1.7] text-ink read-only:text-sub"
          />
        </div>

        <div className="mt-[10px] flex items-center gap-[8px]">
          <LockIcon size={18} color="#5B6470" />
          <span className="text-[14px] text-[#5B6470]">
            전화번호·계좌번호는 자동으로 가렸어요
          </span>
        </div>

        <div className="grow" />

        {loading && (
          <div
            role="status"
            aria-live="polite"
            className="mt-[24px] flex items-center gap-[10px] text-[17px] font-bold text-ink"
          >
            <span
              aria-hidden="true"
              className="h-[20px] w-[20px] shrink-0 animate-spin rounded-full border-[3px] border-[#D9D4C7] border-t-ink"
            />
            {STEP_LABELS[progress ?? "reading"]}
          </div>
        )}

        <div aria-live="polite">
          {error ? (
            <div
              role="alert"
              className="mt-[24px] flex flex-col gap-[6px] rounded-[16px] border-2 border-danger bg-white px-[18px] py-[16px]"
            >
              <span className="text-[17px] font-bold text-danger">
                확인하지 못했어요
              </span>
              <p className="m-0 text-[16px] leading-[1.6] text-ink">{error}</p>
            </div>
          ) : (
            <div
              className={`${loading ? "mt-[12px]" : "mt-[24px]"} flex flex-col gap-[6px] rounded-[16px] bg-ink px-[18px] py-[16px]`}
            >
              <span className="text-[14px] font-bold text-signal">
                {loading ? "살펴보는 동안 알아두세요" : "알고 계셨나요?"}
              </span>
              <p className="m-0 text-[16px] leading-[1.6] text-paper">
                진짜 투자자문 업체는 오픈채팅방에서 1:1로 종목을 찍어줄 수
                없어요. 2024년 8월부터 법으로 금지됐어요.
              </p>
            </div>
          )}
        </div>

        <div className="mt-[14px] grid grid-cols-3 gap-[10px]">
          <button
            type="button"
            onClick={startEditing}
            disabled={loading}
            className="h-[64px] rounded-[18px] border-2 border-[#D9D4C7] bg-white text-[18px] font-bold text-ink disabled:text-[#A8A293]"
          >
            고치기
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading || text.trim() === ""}
            className="col-span-2 flex h-[64px] items-center justify-center gap-[10px] rounded-[18px] bg-ink text-[19px] font-bold text-white disabled:bg-[#A8A293]"
          >
            {loading
              ? "확인하고 있어요"
              : error
                ? "다시 시도"
                : "맞아요, 확인하기"}
          </button>
        </div>
      </div>
    </>
  );
}
