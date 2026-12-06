"use client";

import { useRef, useState } from "react";
import CropSheet from "./CropSheet";
import { CloseIcon, PlusIcon } from "./Icons";
import { MAX_IMAGES } from "@/lib/analysis";
import type { Photo } from "@/lib/image";

export type InputMode = "photo" | "text";

type InputPanelProps = {
  mode: InputMode;
  onModeChange: (mode: InputMode) => void;
  photos: Photo[];
  /** 고른 파일들을 줄여서 추가한다 */
  onAddFiles: (files: File[]) => void;
  onRemovePhoto: (id: string) => void;
  onReplacePhoto: (id: string, photo: Photo) => void;
  /** 사진을 줄이는 중 */
  preparing: boolean;
  /** 사진 고르기·줄이기 문제 안내 (다음 버튼과 무관) */
  photoNotice: string | null;
  /** 사진 읽는 중 */
  reading: boolean;
  /** 사진 읽기 실패 안내. 있으면 '다음' 버튼이 '다시 시도'가 된다 */
  readError: string | null;
  pastedText: string;
  onPastedTextChange: (text: string) => void;
  agreed: boolean;
  onAgreedChange: (agreed: boolean) => void;
  onNext: () => void;
};

// 첫 화면 안의 입력 칸: 사진 또는 글, 전송 동의, 확인 버튼
export default function InputPanel({
  mode,
  onModeChange,
  photos,
  onAddFiles,
  onRemovePhoto,
  onReplacePhoto,
  preparing,
  photoNotice,
  reading,
  readError,
  pastedText,
  onPastedTextChange,
  agreed,
  onAgreedChange,
  onNext,
}: InputPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cropOpen, setCropOpen] = useState(false);

  const hasContent =
    mode === "photo" ? photos.length > 0 : pastedText.trim() !== "";
  const busy = reading || preparing;
  const canGoNext = agreed && hasContent && !busy;
  const showReadError = mode === "photo" && readError;

  const tabClass = (active: boolean) =>
    `h-[48px] rounded-[11px] text-[17px] ${
      active
        ? "bg-white font-bold text-ink"
        : "bg-transparent font-medium text-sub"
    }`;

  return (
    <section
      aria-labelledby="input-title"
      className="flex flex-col rounded-[24px] bg-white p-[18px] shadow-[0_2px_0_#E4DFD3]"
    >
      <h2
        id="input-title"
        className="m-0 text-[22px] leading-[1.35] font-black tracking-[-0.5px]"
      >
        받은 메시지를 보여주세요
      </h2>
      <p className="mt-[6px] mb-0 text-[16px] leading-[1.6] text-sub">
        여러 날 받은 메시지를 한꺼번에 넣으면 지금 사기의 어느 단계인지도 알려
        드려요.
      </p>

      <div
        role="tablist"
        aria-label="보여주는 방법"
        className="mt-[14px] grid grid-cols-2 rounded-[14px] bg-[#EDEAE2] p-[4px]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "photo"}
          onClick={() => onModeChange("photo")}
          className={tabClass(mode === "photo")}
        >
          사진으로
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "text"}
          onClick={() => onModeChange("text")}
          className={tabClass(mode === "text")}
        >
          글로 붙여 넣기
        </button>
      </div>

      {mode === "photo" ? (
        <>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = ""; // 같은 사진을 다시 고를 수 있게
              if (files.length > 0) onAddFiles(files);
            }}
          />
          <div className="mt-[16px] grid grid-cols-3 gap-[10px]">
            {photos.map((p, i) => (
              <div
                key={p.id}
                className="relative h-[132px] overflow-hidden rounded-[14px] border-2 border-ink bg-white"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- 기기 안의 사진(blob URL) */}
                <img
                  src={p.url}
                  alt={`캡처 ${i + 1}`}
                  className="h-full w-full object-cover object-top"
                />
                <span className="absolute bottom-[6px] left-[6px] rounded-[8px] bg-ink/85 px-[8px] py-[2px] text-[14px] font-medium text-white">
                  캡처 {i + 1}
                </span>
                <button
                  type="button"
                  onClick={() => onRemovePhoto(p.id)}
                  disabled={reading}
                  aria-label={`캡처 ${i + 1} 지우기`}
                  className="absolute top-0 right-0 flex h-[44px] w-[44px] items-center justify-center"
                >
                  <span className="flex h-[28px] w-[28px] items-center justify-center rounded-full bg-ink">
                    <CloseIcon size={16} color="#FFFFFF" strokeWidth={2.4} />
                  </span>
                </button>
              </div>
            ))}
            {photos.length < MAX_IMAGES && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy}
                aria-label="사진 더 추가하기"
                className="flex h-[132px] flex-col items-center justify-center gap-[6px] rounded-[14px] border-2 border-dashed border-[#A8A293] bg-transparent"
              >
                <PlusIcon size={28} color="#1B1F24" />
                <span className="text-[14px] font-bold text-ink">
                  {preparing ? "준비 중" : "추가"}
                </span>
              </button>
            )}
          </div>
          {photoNotice && (
            <p
              role="alert"
              className="mt-[10px] mb-0 text-[16px] leading-[1.6] text-danger"
            >
              {photoNotice}
            </p>
          )}

          <div className="mt-[16px] flex items-center gap-[14px] rounded-[16px] bg-[#FFF1D2] p-[16px]">
            <div className="flex h-[72px] w-[56px] shrink-0 flex-col justify-center gap-[6px] rounded-[8px] bg-white px-[8px]">
              <div className="h-[4px] rounded-[2px] bg-[#C9C2B2]" />
              <div className="h-[4px] rounded-[2px] bg-[#C9C2B2]" />
              <div className="h-[10px] rounded-[2px] bg-ink" />
              <div className="h-[4px] rounded-[2px] bg-[#C9C2B2]" />
            </div>
            <div className="flex grow flex-col gap-[6px]">
              <p className="m-0 text-[17px] font-bold text-[#4A2F00]">
                전화번호·이름은 잘라내고 올려주세요
              </p>
              <button
                type="button"
                onClick={() => setCropOpen(true)}
                disabled={photos.length === 0 || busy}
                className="h-[44px] self-start rounded-[12px] border-2 border-[#6B4300] bg-transparent px-[16px] text-[16px] font-bold text-[#4A2F00] disabled:border-[#C9C2B2] disabled:text-[#A8A293]"
              >
                사진 자르기
              </button>
            </div>
          </div>
        </>
      ) : (
        <>
          <label htmlFor="pastedText" className="sr-only">
            받은 메시지
          </label>
          <textarea
            id="pastedText"
            value={pastedText}
            onChange={(e) => onPastedTextChange(e.target.value)}
            placeholder="받은 메시지를 여기에 붙여 넣어 주세요."
            className="mt-[16px] h-[220px] resize-none rounded-[16px] border-2 border-[#D9D4C7] bg-white p-[16px] text-[17px] leading-[1.7] text-ink placeholder:text-[#5B6470]"
          />
        </>
      )}

      {showReadError && (
        <div
          role="alert"
          className="mt-[16px] flex flex-col gap-[6px] rounded-[16px] border-2 border-danger bg-white px-[18px] py-[16px]"
        >
          <span className="text-[17px] font-bold text-danger">
            사진을 읽지 못했어요
          </span>
          <p className="m-0 text-[16px] leading-[1.6] text-ink">{readError}</p>
        </div>
      )}

      <div
        className={`${showReadError ? "mt-[14px]" : "mt-[16px]"} flex flex-col gap-[12px] rounded-[16px] bg-[#F7F5F0] p-[16px]`}
      >
        <p className="m-0 text-[15px] leading-[1.6] text-sub">
          분석을 위해 올리신 내용이 <b className="text-ink">외부 AI로 전송</b>
          돼요. 멈칫은 내용을 저장하지 않고, AI 학습에도 쓰이지 않아요.
        </p>
        <label className="flex min-h-[44px] items-center gap-[12px] text-[17px] font-bold">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => onAgreedChange(e.target.checked)}
            className="m-0 h-[24px] w-[24px] accent-ink"
          />
          확인했어요
        </label>
      </div>

      <button
        type="button"
        onClick={onNext}
        disabled={!canGoNext}
        className="mt-[14px] flex h-[64px] items-center justify-center gap-[10px] rounded-[18px] bg-ink text-[20px] font-bold text-white disabled:bg-[#A8A293]"
      >
        {reading && (
          <span
            aria-hidden="true"
            className="h-[20px] w-[20px] animate-spin rounded-full border-[3px] border-white/40 border-t-white"
          />
        )}
        {reading
          ? "사진을 읽고 있어요"
          : showReadError
            ? "다시 시도"
            : "사기 신호 확인하기"}
      </button>

      {cropOpen && (
        <CropSheet
          photos={photos}
          onCancel={() => setCropOpen(false)}
          onCropped={(id, cropped) => {
            onReplacePhoto(id, cropped);
            setCropOpen(false);
          }}
        />
      )}
    </section>
  );
}
