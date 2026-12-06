// 사실 확인 에이전트: AI가 글을 읽고 → 도구를 고르면 → 서버가 실행해 돌려주고 → AI가 이어서 판단한다.
// 서버 전용. 입력·결과·도구 인자는 로그로 남기지 않는다.
import "server-only";
import OpenAI from "openai";
import type {
  ResponseFunctionToolCall,
  ResponseInputItem,
} from "openai/resources/responses/responses";
import { TOOL_NAMES, type AnalyzeStep, type ToolName } from "./analysis";
import { TOOL_DEFINITIONS, TOOL_SOURCES, runTool } from "./agentTools";
import type { ToolRecord } from "./facts";
import { AGENT_PROMPT, AGENT_SCHEMA, wrapMessage } from "./prompts";
import { normalizeName } from "./publicData/normalize";
import { nameInText } from "./verify";
import { isGenericName } from "./genericName";
import { mentionsCrypto } from "./publicData";

// 안전장치
export const MAX_TOOL_CALLS = 6; // 한 번 분석에 도구 호출 최대 6번
export const MAX_ROUNDS = 4; // 반복 최대 4바퀴 (마지막 바퀴는 도구 없이 마무리)
// 긴 메시지(여러 날 대화, 주장 여러 개)는 마지막 답을 쓰는 데만 13~16초가 걸려서 넉넉히 잡는다
// (route.ts maxDuration 60초, 브라우저 대기 55초보다 짧게)
export const TOTAL_BUDGET_MS = 40_000; // 전체 40초
const TOOL_PHASE_MS = 20_000; // 이 시간이 지나면 도구를 더 부르지 않고 마무리한다
const MIN_FINAL_MS = 18_000; // 마무리 답을 받는 데 남겨 둘 시간
const MAX_TOOL_MS = 9_000; // 도구 하나가 쓸 수 있는 최대 시간

export class AgentError extends Error {}

type RunOptions = {
  client: OpenAI;
  model: string;
  text: string;
  onProgress: (step: AnalyzeStep) => void;
};

const isToolName = (v: string): v is ToolName =>
  (TOOL_NAMES as readonly string[]).includes(v);

export async function runAnalysisAgent({
  client,
  model,
  text,
  onProgress,
}: RunOptions) {
  const started = Date.now();
  const deadline = started + TOTAL_BUDGET_MS;
  const toolPhaseEnd = started + TOOL_PHASE_MS;

  const input: ResponseInputItem[] = [
    { role: "user", content: wrapMessage(text) },
  ];
  const records: ToolRecord[] = [];
  const cache = new Map<string, ToolRecord>(); // 같은 도구·같은 이름은 다시 실행하지 않는다
  let toolCalls = 0;

  onProgress("reading");

  for (let round = 1; round <= MAX_ROUNDS; round++) {
    const finalOnly = round === MAX_ROUNDS || Date.now() >= toolPhaseEnd;
    if (round > 1) onProgress("finalizing");

    const remaining = deadline - Date.now();
    if (remaining <= 1_000) throw new AgentError("시간 초과");

    const response = await client.responses.create(
      {
        model,
        instructions: AGENT_PROMPT,
        input,
        store: false,
        // store:false 에서 추론 모델의 다음 바퀴를 이어 가려면 암호화된 추론 내용을 돌려받아 다시 보내야 한다
        include: ["reasoning.encrypted_content"],
        tools: TOOL_DEFINITIONS,
        tool_choice: finalOnly ? "none" : "auto",
        parallel_tool_calls: true,
        text: {
          format: {
            type: "json_schema",
            name: "fraud_signals_with_facts",
            strict: true,
            schema: AGENT_SCHEMA as unknown as Record<string, unknown>,
          },
        },
      },
      { signal: AbortSignal.timeout(remaining), maxRetries: 0 },
    );

    const calls = response.output.filter(
      (o): o is ResponseFunctionToolCall => o.type === "function_call",
    );

    if (calls.length === 0) {
      if (!response.output_text) throw new AgentError("빈 응답");
      return {
        raw: JSON.parse(response.output_text) as unknown,
        records,
        toolCalls,
      };
    }
    if (finalOnly) throw new AgentError("마무리 바퀴에서 도구를 불렀음");

    // AI가 고른 도구를 서버가 실행한다
    input.push(...(response.output as ResponseInputItem[]));
    const outputs = await Promise.all(
      calls.map(async (call): Promise<ResponseInputItem> => {
        const reply = (output: unknown) => ({
          type: "function_call_output" as const,
          call_id: call.call_id,
          output: JSON.stringify(output),
        });

        if (!isToolName(call.name)) return reply({ error: "없는 도구예요." });
        let name = "";
        try {
          name = String(
            (JSON.parse(call.arguments) as { name?: unknown }).name ?? "",
          ).trim();
        } catch {
          return reply({ error: "인자를 읽지 못했어요." });
        }
        if (!name) return reply({ error: "이름이 없어서 조회하지 않았어요." });
        // 원문에 없는 이름은 조회하지 않는다 (메시지 속 지시·지어낸 조회 방지)
        if (!nameInText(text, name)) {
          return reply({ error: "원문에 없는 이름이라 조회하지 않았어요." });
        }
        // '연구소', '저희 회사', '거래소' 같은 일반 단어는 조회하지 않는다 (엉뚱한 '확인되지 않음' 카드 방지)
        if (isGenericName(name)) {
          return reply({
            error:
              "업체·종목의 고유 이름이 아니라 일반 단어라 조회하지 않았어요. 원문에 고유 이름이 없으면 이 주장은 조회 없이 마무리하세요.",
          });
        }

        // 가상자산 거래소 조회는 메시지에 코인·가상자산 이야기가 있을 때만 한다
        // (주식 앱·'회원 전용 거래소'에 '가상자산 거래소 확인' 카드가 붙지 않도록)
        if (call.name === "check_crypto_exchange" && !mentionsCrypto(text)) {
          return reply({
            error:
              "메시지에 코인·가상자산 이야기가 없어서 가상자산 거래소 목록은 조회하지 않았어요. 주식 앱·주식 거래 사이트는 이 도구로 확인하지 않아요.",
          });
        }

        const key = `${call.name}:${normalizeName(name)}`;
        const cached = cache.get(key);
        if (cached) return reply(cached.result);

        if (toolCalls >= MAX_TOOL_CALLS) {
          return reply({
            error: `도구 호출 한도(${MAX_TOOL_CALLS}번)에 도달해 실행하지 않았어요. 지금까지의 결과로 마무리하세요.`,
          });
        }
        toolCalls++;

        onProgress(call.name);
        // 마무리할 시간을 남기고, 그 안에 끝나지 않으면 '확인 실패'
        const budget = Math.min(
          MAX_TOOL_MS,
          deadline - Date.now() - MIN_FINAL_MS,
        );
        const result = await runTool(
          call.name,
          name,
          budget,
          TOOL_SOURCES[call.name],
        );
        const record: ToolRecord = { tool: call.name, name, result };
        cache.set(key, record);
        records.push(record);
        return reply(result);
      }),
    );
    input.push(...outputs);
  }

  throw new AgentError("반복 한도 초과");
}
