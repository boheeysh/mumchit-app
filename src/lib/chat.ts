// '결과에 대해 묻기' 대화에서 브라우저와 서버가 함께 쓰는 타입·한도·고정 문장
import type { AnalysisResult } from "./analysis";

/** 질문 한 개 최대 글자 수 */
export const MAX_QUESTION_LENGTH = 300;
/** 대화 한 번('처음으로'를 누르기 전까지) 최대 질문 수. 비용 때문에 둔 한도 */
export const MAX_QUESTIONS = 10;
/** 서버로 보내는 이전 대화 최대 개수 (질문·답 합쳐서) */
export const MAX_HISTORY = 2 * MAX_QUESTIONS;
/** 이전 대화 한 개 최대 글자 수 */
export const MAX_HISTORY_TEXT = 1200;

export type ChatRole = "user" | "assistant";
export type ChatMessage = { role: ChatRole; text: string };

/** 분석 결과 중 대화에 필요한 것만 (공공데이터 결과는 서버가 만든 문장만) */
export type ChatContext = {
  text: string; // 가린 원문
  verdict: AnalysisResult["verdict"];
  signals: { type: string; quote: string }[];
  facts: { name: string; statusLabel: string; result: string }[];
};

export type ChatRequest = {
  question: string;
  history: ChatMessage[];
  context: ChatContext | null;
};

export type ChatResponse = { answer: string };

export type ChatErrorCode =
  | "BAD_REQUEST"
  | "EMPTY"
  | "TOO_LONG"
  | "NOT_CONFIGURED"
  | "BUSY"
  | "RATE_LIMITED"
  | "AI_FAILED";

export function toChatContext(
  text: string,
  result: AnalysisResult,
): ChatContext {
  return {
    text,
    verdict: result.verdict,
    signals: result.signals.map(({ type, quote }) => ({ type, quote })),
    facts: result.facts.map(({ name, statusLabel, result: r }) => ({
      name,
      statusLabel,
      result: r,
    })),
  };
}

// ── 고정 답 (AI를 부르지 않는다) ────────────────────────────

/** 정확해야 하는 안내라 AI 대신 미리 써 둔 답을 보여 준다 */
export const SENT_MONEY_QUESTION = "이미 돈을 보냈으면 어떻게 하나요?";
export const SENT_MONEY_ANSWER = [
  "지금 바로 아래 순서대로 연락하세요. 빠를수록 좋아요.",
  "1. 경찰 112에 전화해 투자사기 피해를 신고하세요.",
  "2. 돈을 보낸 은행 고객센터에 전화해 피해 사실을 알리고, 지급정지가 되는지 물어보세요.",
  "3. 금융감독원 1332에서 피해 상담을 받으세요.",
  "상대가 '돈을 돌려주겠다', '수수료만 내면 환불된다'고 해도 더 보내지 마세요. 2차 피해로 이어지는 경우가 많아요.",
].join("\n");

/** AI 답이 원칙에 어긋나 버렸을 때 대신 보여 주는 답 */
export const SAFE_CHAT_ANSWER =
  "이 질문에는 멈칫이 답을 드리기 어려워요. 송금하기 전에 금융감독원 1332에 전화해 받은 메시지를 그대로 읽어 주고 상담받아 보세요.";

/** 첫 화면(분석 전) 추천 질문 */
export const GENERAL_SUGGESTIONS = [
  "리딩방 초대는 왜 조심해야 하나요?",
  "1332에 전화하면 뭐라고 말하나요?",
  "파인에서 어떻게 확인하나요?",
  SENT_MONEY_QUESTION,
];

/** 결과가 나온 뒤 추천 질문 */
export function resultSuggestions(hasRisk: boolean): string[] {
  return [
    hasRisk ? "이 문구가 왜 위험한가요?" : "위험 신호가 없으면 믿어도 되나요?",
    "1332에 전화하면 뭐라고 말하나요?",
    "파인에서 어떻게 확인하나요?",
    SENT_MONEY_QUESTION,
  ];
}
