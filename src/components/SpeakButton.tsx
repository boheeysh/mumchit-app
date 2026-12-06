"use client";

// '소리로 듣기' 버튼. 읽는 중에는 '멈추기'로 바뀐다. 기기 안 한국어 음성이 없으면 그리지 않는다.
import { useSpeech } from "./useSpeech";

export default function SpeakButton({
  label,
  getParts,
  tone = "light",
}: {
  label: string;
  /** 누를 때 읽을 글 (문단 단위) */
  getParts: () => string[];
  /** dark: 어두운 띠 위에 놓일 때 */
  tone?: "light" | "dark";
}) {
  const { supported, speaking, speak, stop } = useSpeech();
  if (!supported) return null;
  const base =
    "flex min-h-[56px] items-center justify-center gap-[10px] rounded-[16px] px-[16px] text-[18px] font-bold";
  const color =
    tone === "dark"
      ? "bg-white/15 text-white border-2 border-white/60"
      : "bg-white text-ink border-2 border-ink";
  return (
    <button
      type="button"
      aria-pressed={speaking}
      onClick={() => (speaking ? stop() : speak(getParts()))}
      className={`${base} ${color}`}
    >
      <span aria-hidden="true" className="text-[20px] leading-none">
        {speaking ? "■" : "▶"}
      </span>
      {speaking ? "읽기 멈추기" : label}
    </button>
  );
}
