// 브라우저에서 /api/analyze 를 부른다. 키는 서버에만 있다.
import type {
  AnalysisResult,
  AnalyzeErrorCode,
  AnalyzeStep,
  AnalyzeStreamEvent,
  ReadImageErrorCode,
  ReadImageResult,
} from "./analysis";
import { VERDICTS } from "./verdict";

const TIMEOUT_MS = 55_000; // 서버 분석 한도 40초 + 여유
const READ_TIMEOUT_MS = 60_000;

const MESSAGES: Record<AnalyzeErrorCode | "NETWORK" | "TIMEOUT", string> = {
  EMPTY: "확인할 내용이 비어 있어요. 받은 메시지를 넣어 주세요.",
  TOO_LONG: "글이 너무 길어요. 5,000자 안으로 줄여서 다시 시도해 주세요.",
  BAD_REQUEST: "내용을 보내지 못했어요. 다시 시도해 주세요.",
  NOT_CONFIGURED:
    "지금은 확인 기능을 쓸 수 없어요. 잠시 후 다시 시도해 주세요.",
  BUSY: "지금 확인하는 분이 많아요. 잠시 후 다시 시도해 주세요.",
  RATE_LIMITED: "잠시 많이 사용하셨어요. 1시간 뒤에 다시 시도해 주세요.",
  AI_FAILED: "지금은 확인이 어려워요. 잠시 후 다시 시도해 주세요.",
  NETWORK: "인터넷 연결이 불안정해요. 연결을 확인하고 다시 시도해 주세요.",
  TIMEOUT: "확인이 너무 오래 걸려요. 잠시 후 다시 시도해 주세요.",
};

export class AnalyzeError extends Error {}

/** 결과 모양이 맞는지 확인한다. 깨진 결과로 빈 화면이 뜨지 않도록 */
function isAnalysisResult(d: unknown): d is AnalysisResult {
  const r = d as Record<string, unknown> | null;
  return (
    !!r &&
    typeof r === "object" &&
    (Object.values(VERDICTS) as unknown[]).includes(r.verdict) &&
    ["signals", "claims", "requested_actions", "facts"].every((k) =>
      Array.isArray(r[k]),
    )
  );
}

/** 기다리는 화면 문구 */
export const STEP_LABELS: Record<AnalyzeStep, string> = {
  reading: "메시지를 읽고 있어요",
  check_listed_stock: "상장 여부를 확인하고 있어요",
  check_financial_company: "금융회사 목록을 확인하고 있어요",
  check_advisory_firm: "투자자문사 목록을 확인하고 있어요",
  get_recent_price: "최근 주가를 확인하고 있어요",
  check_crypto_exchange: "가상자산사업자 목록을 확인하고 있어요",
  finalizing: "결과를 정리하고 있어요",
};

/**
 * /api/analyze 를 부른다. 서버는 진행 단계를 한 줄씩(NDJSON) 보내고, 마지막 줄에 결과를 보낸다.
 * onProgress로 지금 실행 중인 단계를 알려 준다.
 */
export async function analyzeText(
  text: string,
  signal?: AbortSignal,
  onProgress?: (step: AnalyzeStep) => void,
): Promise<AnalysisResult> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const networkError = () => {
    if (signal?.aborted) return new DOMException("aborted", "AbortError");
    return new AnalyzeError(
      timeout.aborted ? MESSAGES.TIMEOUT : MESSAGES.NETWORK,
    );
  };

  let res: Response;
  try {
    res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: combined,
      cache: "no-store",
    });
  } catch {
    throw networkError(); // 사용자가 뒤로 간 경우는 AbortError: 화면에 오류를 띄우지 않는다
  }

  // 입력 오류 등은 스트림이 아니라 보통 JSON으로 온다
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => null);
    const code = (data?.error ?? "AI_FAILED") as AnalyzeErrorCode;
    throw new AnalyzeError(MESSAGES[code] ?? MESSAGES.AI_FAILED);
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (value) buffer += value;
      let nl: number;
      while ((nl = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line) continue;
        const event = JSON.parse(line) as AnalyzeStreamEvent;
        if (event.type === "progress") onProgress?.(event.step);
        else if (event.type === "result") {
          if (isAnalysisResult(event.data)) return event.data;
          throw new AnalyzeError(MESSAGES.AI_FAILED);
        } else
          throw new AnalyzeError(MESSAGES[event.code] ?? MESSAGES.AI_FAILED);
      }
      if (done) break;
    }
  } catch (err) {
    if (err instanceof AnalyzeError) throw err;
    throw combined.aborted
      ? networkError()
      : new AnalyzeError(MESSAGES.AI_FAILED);
  } finally {
    reader.releaseLock();
  }
  throw new AnalyzeError(MESSAGES.AI_FAILED); // 결과 없이 끝남
}

const READ_MESSAGES: Record<
  ReadImageErrorCode | "NETWORK" | "TIMEOUT",
  string
> = {
  NO_IMAGES: "올린 사진이 없어요. 사진을 먼저 골라 주세요.",
  TOO_MANY: "사진은 5장까지 올릴 수 있어요.",
  TOO_LARGE:
    "사진이 너무 커요. 사진 수를 줄이거나 필요한 부분만 잘라서 다시 시도해 주세요.",
  BAD_TYPE: "이 사진 형식은 읽을 수 없어요. 캡처 화면을 다시 골라 주세요.",
  UNREADABLE:
    "사진에서 글자를 찾지 못했어요. 글자가 잘 보이는 캡처로 다시 올려 주세요.",
  BAD_REQUEST: "사진을 보내지 못했어요. 다시 시도해 주세요.",
  NOT_CONFIGURED:
    "지금은 사진 읽기를 쓸 수 없어요. 잠시 후 다시 시도해 주세요.",
  BUSY: "지금 사진을 읽는 분이 많아요. 잠시 후 다시 시도해 주세요.",
  RATE_LIMITED: "잠시 많이 사용하셨어요. 1시간 뒤에 다시 시도해 주세요.",
  AI_FAILED: "지금은 사진을 읽기 어려워요. 잠시 후 다시 시도해 주세요.",
  NETWORK: "인터넷 연결이 불안정해요. 연결을 확인하고 다시 시도해 주세요.",
  TIMEOUT: "사진 읽기가 너무 오래 걸려요. 사진 수를 줄여서 다시 시도해 주세요.",
};

/** 사진들의 글자를 받아쓴다. 사진은 브라우저에서 이미 줄인 JPEG다 */
export async function readImages(
  images: Blob[],
  signal?: AbortSignal,
): Promise<string> {
  const timeout = AbortSignal.timeout(READ_TIMEOUT_MS);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

  const form = new FormData();
  images.forEach((b, i) => form.append("images", b, `capture-${i + 1}.jpg`));

  let res: Response;
  try {
    res = await fetch("/api/read-image", {
      method: "POST",
      body: form,
      signal: combined,
      cache: "no-store",
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new AnalyzeError(
      timeout.aborted ? READ_MESSAGES.TIMEOUT : READ_MESSAGES.NETWORK,
    );
  }

  const data = (await res.json().catch(() => null)) as
    (ReadImageResult & { error?: ReadImageErrorCode }) | null;
  if (!res.ok || !data || data.error || typeof data.transcript !== "string") {
    const code = data?.error ?? "AI_FAILED";
    throw new AnalyzeError(READ_MESSAGES[code] ?? READ_MESSAGES.AI_FAILED);
  }
  return data.transcript;
}
