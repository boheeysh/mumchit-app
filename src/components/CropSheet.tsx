"use client";

import { useEffect, useRef, useState } from "react";
import { cropPhoto, type Photo } from "@/lib/image";

type CropSheetProps = {
  photos: Photo[];
  initialIndex?: number;
  onCancel: () => void;
  /** 잘라낸 새 사진으로 바꾼다 */
  onCropped: (id: string, cropped: Photo) => void;
};

type Box = { x: number; y: number; w: number; h: number };

const MIN_SIZE = 24; // 화면 픽셀. 이보다 작은 사각형은 실수로 보고 무시한다

/**
 * 간단한 사진 자르기: 사진 위에 손가락이나 마우스로 사각형을 그려 남길 부분만 고른다.
 * 전화번호·이름이 찍힌 부분을 빼고 올리도록 돕는 용도.
 */
export default function CropSheet({
  photos,
  initialIndex = 0,
  onCancel,
  onCropped,
}: CropSheetProps) {
  const [index, setIndex] = useState(Math.min(initialIndex, photos.length - 1));
  const [box, setBox] = useState<Box | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  const photo = photos[index];

  // 창이 열려 있는 동안 뒤 화면이 스크롤되지 않게 한다
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const pointFrom = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(Math.max(e.clientX - r.left, 0), r.width),
      y: Math.min(Math.max(e.clientY - r.top, 0), r.height),
    };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = pointFrom(e);
    setBox({ ...start.current, w: 0, h: 0 });
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    const p = pointFrom(e);
    const s = start.current;
    setBox({
      x: Math.min(s.x, p.x),
      y: Math.min(s.y, p.y),
      w: Math.abs(p.x - s.x),
      h: Math.abs(p.y - s.y),
    });
  };

  const onPointerUp = () => {
    start.current = null;
    setBox((b) => (b && b.w >= MIN_SIZE && b.h >= MIN_SIZE ? b : null));
  };

  const selectPhoto = (i: number) => {
    setIndex(i);
    setBox(null);
    setError(null);
  };

  const apply = async () => {
    const img = imgRef.current;
    if (!box || !img || !photo) return;
    // 화면 좌표 → 사진의 실제 픽셀 좌표
    const sx = photo.width / img.clientWidth;
    const sy = photo.height / img.clientHeight;
    setSaving(true);
    setError(null);
    try {
      const cropped = await cropPhoto(photo, {
        x: Math.round(box.x * sx),
        y: Math.round(box.y * sy),
        w: Math.max(1, Math.round(box.w * sx)),
        h: Math.max(1, Math.round(box.h * sy)),
      });
      onCropped(photo.id, cropped);
    } catch {
      setError("사진을 자르지 못했어요. 다시 그려 주세요.");
      setSaving(false);
    }
  };

  if (!photo) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="crop-title"
      className="fixed inset-0 z-50 flex justify-center bg-ink"
    >
      <div className="flex h-dvh w-full max-w-[390px] flex-col px-[24px] pt-[28px] pb-[24px] text-white">
        <h2
          id="crop-title"
          className="m-0 text-[22px] leading-[1.35] font-black tracking-[-0.5px]"
        >
          남길 부분을 그려 주세요
        </h2>
        <p className="mt-[8px] mb-0 text-[16px] leading-[1.6] text-[#D9D4C7]">
          사진 위를 손가락으로 끌어 사각형을 그리면, 그 안쪽만 남아요.
          전화번호와 이름은 빼 주세요.
        </p>

        {photos.length > 1 && (
          <div
            className="mt-[14px] flex gap-[8px]"
            role="tablist"
            aria-label="자를 사진 고르기"
          >
            {photos.map((p, i) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`캡처 ${i + 1}`}
                onClick={() => selectPhoto(i)}
                className={`h-[56px] w-[48px] overflow-hidden rounded-[10px] border-2 ${
                  i === index
                    ? "border-signal"
                    : "border-transparent opacity-60"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- 기기 안의 사진(blob URL) */}
                <img
                  src={p.url}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        <div className="mt-[16px] flex min-h-0 grow items-center justify-center">
          <div className="relative max-h-full overflow-hidden rounded-[8px]">
            {/* eslint-disable-next-line @next/next/no-img-element -- 기기 안의 사진(blob URL) */}
            <img
              ref={imgRef}
              src={photo.url}
              alt={`캡처 ${index + 1}`}
              draggable={false}
              className="block max-h-[calc(100dvh-330px)] w-auto max-w-full select-none"
            />
            <div
              className="absolute inset-0 cursor-crosshair touch-none"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              data-testid="crop-area"
            >
              {box && (
                <div
                  className="pointer-events-none absolute border-2 border-signal shadow-[0_0_0_9999px_rgba(0,0,0,0.6)]"
                  style={{
                    left: box.x,
                    top: box.y,
                    width: box.w,
                    height: box.h,
                  }}
                />
              )}
            </div>
          </div>
        </div>

        <p
          aria-live="polite"
          className="mt-[10px] mb-0 min-h-[24px] text-[16px] text-[#FFD9CF]"
        >
          {error}
        </p>

        <div className="mt-[6px] grid grid-cols-2 gap-[10px]">
          <button
            type="button"
            onClick={onCancel}
            className="h-[56px] rounded-[16px] border-2 border-[#5B6470] bg-transparent text-[17px] font-bold text-white"
          >
            취소
          </button>
          <button
            type="button"
            onClick={() => setBox(null)}
            disabled={!box}
            className="h-[56px] rounded-[16px] border-2 border-[#5B6470] bg-transparent text-[17px] font-bold text-white disabled:text-[#5B6470]"
          >
            다시 그리기
          </button>
          <button
            type="button"
            onClick={apply}
            disabled={!box || saving}
            className="col-span-2 h-[64px] rounded-[18px] bg-signal text-[19px] font-bold text-ink disabled:bg-[#5B6470] disabled:text-[#A8A293]"
          >
            {saving ? "자르고 있어요" : "이 부분만 남기기"}
          </button>
        </div>
      </div>
    </div>
  );
}
