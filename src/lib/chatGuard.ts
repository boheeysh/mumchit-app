// 대화 답 검문: AI 답을 그대로 믿지 않는다.
import { SAFE_CHAT_ANSWER } from "./chat";
import { hasForbiddenPhrase } from "./guard";
import { squash } from "./verify";

/** 큰따옴표(“ ” 또는 " ") 안의 글 */
const DOUBLE_QUOTED = /“([^”]+)”|"([^"]+)"/g;

export function quotedSpans(answer: string): string[] {
  return [...answer.matchAll(DOUBLE_QUOTED)]
    .map((m) => squash(m[1] ?? m[2] ?? ""))
    .filter((q) => q.length > 0);
}

export type ChatCheck = {
  answer: string;
  replaced: false | "forbidden" | "quote" | "empty";
};

/**
 * - 안전 판정·투자 조언 표현이 있으면 답 전체를 고정 문장으로 바꾼다 (절대 원칙 1·2)
 * - 큰따옴표로 인용한 글이 받은 메시지(또는 질문)에 없으면 고정 문장으로 바꾼다 (절대 원칙 3)
 */
export function checkChatAnswer(raw: string, sources: string[]): ChatCheck {
  const answer = raw
    .replace(/\*\*/g, "")
    .replace(/^#+\s*/gm, "")
    .trim();
  if (!answer) return { answer: SAFE_CHAT_ANSWER, replaced: "empty" };
  if (hasForbiddenPhrase(answer))
    return { answer: SAFE_CHAT_ANSWER, replaced: "forbidden" };
  const body = sources.map(squash);
  const fake = quotedSpans(answer).some(
    (q) => !body.some((b) => b.includes(q)),
  );
  if (fake) return { answer: SAFE_CHAT_ANSWER, replaced: "quote" };
  return { answer, replaced: false };
}
