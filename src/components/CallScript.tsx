"use client";

// '1332에 말할 내용 보기': 고른 값과 분석 결과로 전화 대본을 만든다. 서버로 보내지 않는다.
import { useId, useState } from "react";
import type { AnalysisResult } from "@/lib/analysis";
import {
  CHANNELS,
  SENT_FIRST_NOTICE,
  buildCallScript,
  prepareList,
  type CallChoices,
} from "@/lib/callScript";
import { copyText } from "@/lib/familyShare";
import { toSpoken } from "@/lib/speech";
import SpeakButton from "./SpeakButton";

type Option<T> = { label: string; value: T };

function Choice<T>({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: Option<T>[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-[8px]">
      <span id={id} className="text-[17px] font-bold">
        {title}
      </span>
      <div className="flex flex-wrap gap-[8px]">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.label}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.value)}
              className={`min-h-[48px] rounded-[14px] border-2 px-[14px] text-[17px] font-bold ${
                on
                  ? "border-ink bg-ink text-white"
                  : "border-[#D9D4C7] bg-white text-ink"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function CallScript({
  result,
  original,
}: {
  result: AnalysisResult;
  original: string;
}) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [choices, setChoices] = useState<CallChoices>({
    channel: null,
    sent: null,
    hasContact: null,
  });
  const [notice, setNotice] = useState("");

  const lines = buildCallScript(result, original, choices);
  const set = (patch: Partial<CallChoices>) => {
    setChoices((c) => ({ ...c, ...patch }));
    setNotice("");
  };

  const copy = async () => {
    const ok = await copyText(lines.join("\n"));
    setNotice(
      ok
        ? "대본을 복사했어요. 메모 앱에 붙여넣어 두고 전화할 때 보세요."
        : "복사하지 못했어요. 대본 글을 길게 눌러 복사해 주세요.",
    );
  };

  return (
    <section className="flex flex-col rounded-[18px] border-2 border-ink bg-white">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[60px] items-center justify-between gap-[10px] px-[18px] text-left text-[19px] font-black text-ink"
      >
        1332에 말할 내용 보기
        <span className="shrink-0 text-[16px] font-bold text-sub">
          {open ? "접기" : "펼치기"}
        </span>
      </button>

      {open && (
        <div
          id={panelId}
          className="flex flex-col gap-[16px] border-t-2 border-[#EDEAE2] p-[18px]"
        >
          <p className="m-0 text-[17px] leading-[1.6] text-sub">
            아래를 고르면 전화로 읽을 대본이 만들어져요. 고른 내용은 이 화면에만
            있고 저장하지 않아요.
          </p>

          <Choice
            title="어디서 연락을 받았나요?"
            options={CHANNELS.map((c) => ({ label: c, value: c }))}
            value={choices.channel}
            onChange={(channel) => set({ channel })}
          />
          <Choice
            title="돈을 보냈나요?"
            options={[
              { label: "아직 안 보냈어요", value: false },
              { label: "이미 보냈어요", value: true },
            ]}
            value={choices.sent}
            onChange={(sent) => set({ sent })}
          />
          <Choice
            title="상대 연락처나 계좌번호를 갖고 있나요?"
            options={[
              { label: "있어요", value: true },
              { label: "없어요", value: false },
            ]}
            value={choices.hasContact}
            onChange={(hasContact) => set({ hasContact })}
          />

          {choices.sent === true && (
            <div className="flex flex-col gap-[10px] rounded-[14px] bg-danger p-[16px] text-white">
              <p className="m-0 text-[17px] leading-[1.6] font-bold">
                {SENT_FIRST_NOTICE}
              </p>
              <a
                href="tel:112"
                className="flex h-[56px] items-center justify-center rounded-[14px] bg-white text-[18px] font-bold text-ink no-underline"
              >
                112에 먼저 신고하기
              </a>
            </div>
          )}

          <div className="flex flex-col gap-[6px]">
            <span className="text-[17px] font-bold">전화 전에 준비할 것</span>
            <ul className="m-0 flex list-disc flex-col gap-[4px] pl-[22px] text-[17px] leading-[1.6]">
              {prepareList(choices).map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-[8px]">
            <span className="text-[17px] font-bold">이렇게 말해 보세요</span>
            <div className="flex flex-col gap-[10px] rounded-[14px] bg-[#FFF1D2] p-[16px] select-text">
              {lines.map((l) => (
                <p
                  key={l}
                  className="m-0 text-[19px] leading-[1.6] text-[#2A1F00]"
                >
                  {l}
                </p>
              ))}
            </div>
          </div>

          <SpeakButton
            label="대본 소리로 듣기"
            getParts={() => lines.map(toSpoken)}
          />
          <button
            type="button"
            onClick={copy}
            className="flex h-[56px] items-center justify-center rounded-[14px] bg-[#EDEAE2] text-[17px] font-bold text-ink"
          >
            대본 복사
          </button>
          <p
            role="status"
            aria-live="polite"
            className={`m-0 text-[16px] leading-[1.6] font-bold ${notice ? "" : "hidden"}`}
          >
            {notice}
          </p>
          <p className="m-0 text-[15px] leading-[1.6] text-sub">
            대본은 참고용이에요. 상담원이 묻는 것에 편하게 답하시면 돼요.
          </p>
        </div>
      )}
    </section>
  );
}
