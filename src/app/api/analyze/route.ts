// 서버 전용. API 키는 여기서만 읽는다 (절대 원칙 6).
// 입력 원문과 분석 결과는 저장하거나 로그로 남기지 않는다 (절대 원칙 7).
// 응답은 NDJSON 스트림: 진행 단계(progress)를 한 줄씩 보내고, 마지막에 result 또는 error 한 줄.
import OpenAI from "openai";
import { checkRateLimit, rateLimited } from "@/lib/server/rateLimit";
import {
  MAX_TEXT_LENGTH,
  type AnalyzeErrorCode,
  type AnalyzeStreamEvent,
} from "@/lib/analysis";
import { runAnalysisAgent, TOTAL_BUDGET_MS } from "@/lib/agent";
import { maskSensitive } from "@/lib/mask";
import { verifyAnalysis } from "@/lib/verify";

export const maxDuration = 60;

const fail = (status: number, code: AnalyzeErrorCode) =>
  Response.json({ error: code }, { status });

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL;
  if (!apiKey || !model) return fail(500, "NOT_CONFIGURED");

  // IP당 1시간 20번 (두 API 합산)
  const retryAfter = checkRateLimit(request);
  if (retryAfter !== null) return rateLimited(retryAfter);

  let text: unknown;
  try {
    ({ text } = await request.json());
  } catch {
    return fail(400, "BAD_REQUEST");
  }
  if (typeof text !== "string") return fail(400, "BAD_REQUEST");
  if (text.trim() === "") return fail(400, "EMPTY");
  if (text.length > MAX_TEXT_LENGTH) return fail(413, "TOO_LONG");
  // 브라우저에서 가렸더라도 서버에서 한 번 더 가린 뒤 AI에 보낸다 (인용 검문도 이 글 기준)
  const original = maskSensitive(text);

  const client = new OpenAI({
    apiKey,
    timeout: TOTAL_BUDGET_MS,
    maxRetries: 0,
  });
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: AnalyzeStreamEvent) =>
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      try {
        const { raw, records } = await runAnalysisAgent({
          client,
          model,
          text: original,
          onProgress: (step) => send({ type: "progress", step }),
        });
        // 인용 검문 + 사실 확인 결과는 실제 도구 실행 기록으로 만든다
        send({ type: "result", data: verifyAnalysis(original, raw, records) });
      } catch (err) {
        // 내용은 남기지 않고 오류 종류만 남긴다
        const status = err instanceof OpenAI.APIError ? err.status : undefined;
        console.error("[analyze] 분석 실패", {
          name: err instanceof Error ? err.name : "Unknown",
          status,
        });
        send({ type: "error", code: status === 429 ? "BUSY" : "AI_FAILED" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
