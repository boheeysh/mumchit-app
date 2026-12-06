"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_QUESTION_LENGTH, type ChatMessage } from "@/lib/chat";

type ChatPanelProps = {
  messages: ChatMessage[];
  suggestions: string[];
  /** 분석 결과가 있는지 (안내 문구만 달라진다) */
  hasContext: boolean;
  sending: boolean;
  error: string | null;
  remaining: number;
  onAsk: (question: string) => void;
  /** PC에서 오른쪽에 붙을 때 화면 높이에 맞춰 안쪽만 스크롤 */
  sticky?: boolean;
};

export default function ChatPanel({
  messages,
  suggestions,
  hasContext,
  sending,
  error,
  remaining,
  onAsk,
  sticky = false,
}: ChatPanelProps) {
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const limitReached = remaining <= 0;
  const canSend = draft.trim() !== "" && !sending && !limitReached;

  // 새 메시지가 오면 (PC 고정 칸처럼 안쪽이 스크롤될 때) 맨 아래로
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, sending]);

  const send = (q: string) => {
    if (!q.trim() || sending) return;
    onAsk(q.trim());
    setDraft("");
  };

  return (
    <section
      aria-labelledby="chat-title"
      className={`flex flex-col rounded-[24px] bg-white p-[18px] shadow-[0_2px_0_#E4DFD3] ${
        sticky ? "lg:sticky lg:top-[88px] lg:max-h-[calc(100dvh-112px)]" : ""
      }`}
    >
      <div className="flex items-center gap-[10px]">
        <span
          aria-hidden="true"
          className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[12px] bg-signal text-[18px] font-black text-ink"
        >
          ?
        </span>
        <h2
          id="chat-title"
          className="m-0 text-[22px] leading-[1.35] font-black tracking-[-0.5px]"
        >
          {hasContext ? "이 결과에 대해 물어보세요" : "궁금한 점을 물어보세요"}
        </h2>
      </div>
      <p className="mt-[8px] mb-0 text-[16px] leading-[1.6] text-sub">
        {hasContext
          ? "방금 확인한 메시지와 결과를 바탕으로 답해 드려요."
          : "투자사기에 대해 물어보세요. 메시지를 확인한 뒤에는 그 결과에 대해서도 물어볼 수 있어요."}
      </p>

      <div
        ref={listRef}
        aria-live="polite"
        // 휴대폰에서는 칸 안 스크롤 없이 페이지와 함께 늘어난다 (안쪽 스크롤은 어르신께 어렵다).
        // PC 오른쪽 고정 칸에서만 화면 높이에 맞춰 안쪽을 스크롤한다
        className={`mt-[14px] flex flex-col gap-[10px] ${
          sticky ? "lg:min-h-[160px] lg:grow lg:overflow-y-auto" : ""
        } ${messages.length === 0 && !sending ? "hidden" : ""}`}
      >
        {messages.map((m, i) =>
          m.role === "user" ? (
            <p
              key={i}
              className="m-0 max-w-[85%] self-end rounded-[18px] rounded-br-[6px] bg-ink px-[16px] py-[12px] text-[17px] leading-[1.6] break-keep whitespace-pre-line text-white"
            >
              {m.text}
            </p>
          ) : (
            <p
              key={i}
              className="m-0 max-w-[92%] self-start rounded-[18px] rounded-bl-[6px] bg-[#F7F5F0] px-[16px] py-[12px] text-[17px] leading-[1.7] break-keep whitespace-pre-line text-ink"
            >
              {m.text}
            </p>
          ),
        )}
        {sending && (
          <p className="m-0 flex items-center gap-[10px] self-start rounded-[18px] rounded-bl-[6px] bg-[#F7F5F0] px-[16px] py-[12px] text-[17px] text-sub">
            <span
              aria-hidden="true"
              className="h-[18px] w-[18px] animate-spin rounded-full border-[3px] border-[#C9C2B2] border-t-ink"
            />
            답을 쓰고 있어요
          </p>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="mt-[10px] mb-0 text-[16px] leading-[1.6] font-bold text-danger"
        >
          {error}
        </p>
      )}

      {!limitReached && (
        <div className="mt-[14px] flex flex-col gap-[8px]">
          {suggestions.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => send(q)}
              disabled={sending}
              className="min-h-[52px] rounded-[14px] border-2 border-[#D9D4C7] bg-white px-[14px] py-[10px] text-left text-[17px] leading-[1.5] font-bold text-ink disabled:text-[#A8A293]"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {limitReached ? (
        <p className="mt-[14px] mb-0 rounded-[14px] bg-[#FFF1D2] p-[14px] text-[16px] leading-[1.6] font-bold text-[#4A2F00]">
          이번 확인에서 할 수 있는 질문을 다 쓰셨어요. 더 궁금한 점은 금감원
          1332에 물어보세요.
        </p>
      ) : (
        <form
          className="mt-[12px] flex flex-col gap-[8px]"
          onSubmit={(e) => {
            e.preventDefault();
            send(draft);
          }}
        >
          <label htmlFor="chat-input" className="sr-only">
            질문
          </label>
          <textarea
            id="chat-input"
            value={draft}
            onChange={(e) =>
              setDraft(e.target.value.slice(0, MAX_QUESTION_LENGTH))
            }
            onKeyDown={(e) => {
              // 한글 조합 중 Enter는 무시, Shift+Enter는 줄바꿈
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                send(draft);
              }
            }}
            rows={2}
            placeholder="직접 질문을 적어 주세요"
            className="resize-none rounded-[14px] border-2 border-[#D9D4C7] bg-white p-[14px] text-[17px] leading-[1.6] text-ink placeholder:text-[#5B6470]"
          />
          <div className="flex flex-wrap items-center gap-[10px]">
            <span className="grow text-[15px] whitespace-nowrap text-[#5B6470]">
              남은 질문 {remaining}번
            </span>
            <button
              type="submit"
              disabled={!canSend}
              className="h-[56px] min-w-[112px] grow-0 rounded-[16px] bg-ink px-[20px] text-[18px] font-bold text-white disabled:bg-[#A8A293]"
            >
              보내기
            </button>
          </div>
        </form>
      )}

      <p className="mt-[12px] mb-0 text-[14px] leading-[1.6] text-[#5B6470]">
        답은 참고용이에요. 안전을 보증하거나 투자 판단을 드리지 않아요. 질문은
        외부 AI로 전송되고 저장되지 않아요.
      </p>
    </section>
  );
}
