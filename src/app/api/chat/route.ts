// 서버 전용: '결과에 대해 묻기' 대화. API 키는 여기서만 읽는다 (절대 원칙 6).
// 질문·받은 메시지·답은 저장하거나 로그로 남기지 않는다 (절대 원칙 7).
// 답은 검문(금지 표현·지어낸 인용)을 거친 뒤 한 번에 보낸다. 그래서 글자가 흘러나오는 스트리밍은 쓰지 않는다.
import OpenAI from "openai";
import { checkRateLimit, rateLimited } from "@/lib/server/rateLimit";
import { MAX_TEXT_LENGTH, SIGNAL_TYPES } from "@/lib/analysis";
import { VERDICTS } from "@/lib/verdict";
import {
  MAX_HISTORY,
  MAX_HISTORY_TEXT,
  MAX_QUESTION_LENGTH,
  type ChatContext,
  type ChatErrorCode,
  type ChatMessage,
  type ChatResponse,
} from "@/lib/chat";
import { answerQuestion } from "@/lib/server/chatAnswer";
import { maskSensitive } from "@/lib/mask";

export const maxDuration = 30;

const fail = (status: number, code: ChatErrorCode) =>
  Response.json({ error: code }, { status });

const isStr = (v: unknown): v is string => typeof v === "string";

function parseHistory(v: unknown): ChatMessage[] | null {
  if (!Array.isArray(v) || v.length > MAX_HISTORY) return null;
  const out: ChatMessage[] = [];
  for (const m of v) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || !isStr(m.text))
      return null;
    if (m.text.length > MAX_HISTORY_TEXT) return null;
    out.push({ role: m.role, text: maskSensitive(m.text) });
  }
  return out;
}

function parseContext(v: unknown): ChatContext | null | undefined {
  if (v === null) return null;
  const c = v as Record<string, unknown> | undefined;
  if (!c || typeof c !== "object") return undefined;
  if (!isStr(c.text) || c.text.length > MAX_TEXT_LENGTH) return undefined;
  if (!(Object.values(VERDICTS) as unknown[]).includes(c.verdict))
    return undefined;
  if (!Array.isArray(c.signals) || c.signals.length > 20) return undefined;
  if (!Array.isArray(c.facts) || c.facts.length > 10) return undefined;
  const text = maskSensitive(c.text);
  const signals = c.signals
    .filter(
      (s) =>
        s &&
        (SIGNAL_TYPES as readonly unknown[]).includes(s.type) &&
        isStr(s.quote) &&
        s.quote.length <= 500,
    )
    .map((s) => ({ type: s.type as string, quote: s.quote as string }));
  const facts = c.facts
    .filter(
      (f) =>
        f &&
        isStr(f.name) &&
        isStr(f.statusLabel) &&
        isStr(f.result) &&
        f.name.length + f.statusLabel.length + f.result.length <= 600,
    )
    .map((f) => ({
      name: f.name,
      statusLabel: f.statusLabel,
      result: f.result,
    }));
  return {
    text,
    verdict: c.verdict as ChatContext["verdict"],
    signals,
    facts,
  };
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL;
  if (!apiKey || !model) return fail(500, "NOT_CONFIGURED");

  // IP당 1시간 질문 40번 (분석과 따로 센다)
  const retryAfter = checkRateLimit(request, "chat");
  if (retryAfter !== null) return rateLimited(retryAfter);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return fail(400, "BAD_REQUEST");
  }
  if (!isStr(body.question)) return fail(400, "BAD_REQUEST");
  const question = maskSensitive(body.question.trim());
  if (!question) return fail(400, "EMPTY");
  if (question.length > MAX_QUESTION_LENGTH) return fail(413, "TOO_LONG");
  const history = parseHistory(body.history ?? []);
  const context = parseContext(body.context ?? null);
  if (!history || context === undefined) return fail(400, "BAD_REQUEST");

  const client = new OpenAI({ apiKey, timeout: 20_000, maxRetries: 1 });
  try {
    const { answer } = await answerQuestion(
      client,
      model,
      question,
      history,
      context,
    );
    return Response.json({ answer } satisfies ChatResponse, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    // 내용은 남기지 않고 오류 종류만 남긴다
    const status = err instanceof OpenAI.APIError ? err.status : undefined;
    console.error("[chat] 답변 실패", {
      name: err instanceof Error ? err.name : "Unknown",
      status,
    });
    return fail(
      status === 429 ? 503 : 502,
      status === 429 ? "BUSY" : "AI_FAILED",
    );
  }
}
