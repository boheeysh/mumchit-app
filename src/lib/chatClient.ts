// 브라우저에서 /api/chat 을 부른다. 키는 서버에만 있다.
import type { ChatErrorCode, ChatRequest } from "./chat";

const TIMEOUT_MS = 30_000;

const MESSAGES: Record<ChatErrorCode | "NETWORK" | "TIMEOUT", string> = {
  BAD_REQUEST: "질문을 보내지 못했어요. 다시 시도해 주세요.",
  EMPTY: "질문을 적어 주세요.",
  TOO_LONG: "질문이 너무 길어요. 300자 안으로 줄여 주세요.",
  NOT_CONFIGURED:
    "지금은 질문 기능을 쓸 수 없어요. 잠시 후 다시 시도해 주세요.",
  BUSY: "지금 질문하는 분이 많아요. 잠시 후 다시 시도해 주세요.",
  RATE_LIMITED: "잠시 많이 질문하셨어요. 1시간 뒤에 다시 시도해 주세요.",
  AI_FAILED: "지금은 답을 드리기 어려워요. 잠시 후 다시 시도해 주세요.",
  NETWORK: "인터넷 연결이 불안정해요. 연결을 확인하고 다시 시도해 주세요.",
  TIMEOUT: "답이 너무 오래 걸려요. 잠시 후 다시 시도해 주세요.",
};

export class ChatError extends Error {}

export async function askChat(
  req: ChatRequest,
  signal?: AbortSignal,
): Promise<string> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  let res: Response;
  try {
    res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
      signal: combined,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ChatError(timeout.aborted ? MESSAGES.TIMEOUT : MESSAGES.NETWORK);
  }
  const data = (await res.json().catch(() => null)) as {
    answer?: unknown;
    error?: ChatErrorCode;
  } | null;
  if (!res.ok || typeof data?.answer !== "string") {
    const code = data?.error;
    throw new ChatError((code && MESSAGES[code]) ?? MESSAGES.AI_FAILED);
  }
  return data.answer;
}
