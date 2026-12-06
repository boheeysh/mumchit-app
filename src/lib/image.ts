// 브라우저 전용: 사진을 줄이고 자른다. 사진은 이 기기 안에서만 다룬다.
import { IMAGE_MAX_SIDE, MAX_IMAGE_BYTES } from "./analysis";

export type Photo = {
  id: string;
  blob: Blob;
  /** 미리보기용 object URL. 지울 때 revokePhoto로 해제한다 */
  url: string;
  width: number;
  height: number;
};

export class PhotoError extends Error {}

/** 사진 구분용 id. crypto.randomUUID는 https·localhost에서만 있어서
 * (휴대폰으로 http://192.168.x.x 개발 서버를 열 때 없음) getRandomValues로 만든다 */
function photoId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function loadImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(
        new PhotoError("이 사진은 열 수 없어요. 캡처 화면을 다시 골라 주세요."),
      );
    };
    img.src = url;
  });
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) =>
        b ? resolve(b) : reject(new PhotoError("사진을 줄이지 못했어요.")),
      "image/jpeg",
      quality,
    ),
  );
}

/** 원본의 (sx, sy, sw, sh) 부분을 긴 변 IMAGE_MAX_SIDE 이하 JPEG로 그린다 */
async function render(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
): Promise<Photo> {
  const scale = Math.min(1, IMAGE_MAX_SIDE / Math.max(sw, sh));
  const width = Math.max(1, Math.round(sw * scale));
  const height = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new PhotoError("사진을 줄이지 못했어요.");
  ctx.fillStyle = "#FFFFFF"; // 투명한 PNG가 검게 나오지 않도록
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);

  let blob = await toJpeg(canvas, 0.85);
  for (const q of [0.7, 0.55]) {
    if (blob.size <= MAX_IMAGE_BYTES) break;
    blob = await toJpeg(canvas, q);
  }
  return {
    id: photoId(),
    blob,
    url: URL.createObjectURL(blob),
    width,
    height,
  };
}

/** 고른 사진을 긴 변 1600px 이하 JPEG로 줄인다 (휴대폰 사진의 회전 정보는 브라우저가 반영) */
export async function preparePhoto(file: Blob): Promise<Photo> {
  const img = await loadImage(file);
  return render(img, 0, 0, img.naturalWidth, img.naturalHeight);
}

export type CropRect = { x: number; y: number; w: number; h: number };

/** rect는 사진의 실제 픽셀 좌표 */
export async function cropPhoto(photo: Photo, rect: CropRect): Promise<Photo> {
  const img = await loadImage(photo.blob);
  return render(img, rect.x, rect.y, rect.w, rect.h);
}

export function revokePhoto(photo: Photo) {
  URL.revokeObjectURL(photo.url);
}
