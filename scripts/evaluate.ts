// 멈칫 성능 평가: tests/cases.json 의 예시를 /api/analyze 와 같은 로직에 넣고 결과를 채점한다.
// 실행: npm run eval  (옵션: -- --only scam-03,normal-12  -- --concurrency 3)
// 결과: reports/evaluation.md (표), reports/evaluation-raw.json (예시별 원본)
// 키 값은 출력하지 않는다. 시험용 가짜 메시지만 다루므로 결과를 파일로 남긴다.
import fs from "node:fs";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import OpenAI from "openai";
import { SIGNAL_TYPES, type AnalysisResult } from "@/lib/analysis";
import { runAnalysisAgent, TOTAL_BUDGET_MS } from "@/lib/agent";
import { maskSensitive } from "@/lib/mask";
import { VERDICTS } from "@/lib/verdict";
import { isTooShortQuote, squash, verifyAnalysis } from "@/lib/verify";

type Case = {
  id: string;
  label: "scam" | "normal";
  types: string[];
  tricky?: boolean;
  source?: string;
  text: string;
  /** 정답 진행 단계 (붙인 사례만) */
  stage?: string;
};

type Outcome = {
  id: string;
  label: Case["label"];
  tricky: boolean;
  types: string[];
  text: string;
  ms: number;
  error?: string;
  verdict?: string;
  flagged?: boolean;
  foundTypes?: string[];
  signals?: AnalysisResult["signals"];
  facts?: { tool: string; name: string; status: string }[];
  toolCalls?: number;
  rawSignals?: number;
  hallucinatedQuotes?: string[];
  duplicateQuotes?: number;
  shortQuotes?: string[];
  badTypes?: number;
  expectedStage?: string;
  /** 화면에 나간 단계 (검문 뒤, 없으면 null) */
  stage?: string | null;
  stageQuote?: string;
  /** AI가 낸 단계 (검문 전) */
  rawStage?: string;
};

const ROOT = process.cwd(); // npm run eval 은 프로젝트 폴더에서 실행된다
loadEnvConfig(ROOT, true, { info: () => {}, error: console.error });

// ── 옵션 ──
const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const only = opt("only")
  ?.split(",")
  .map((s) => s.trim());
const concurrency = Math.max(1, Number(opt("concurrency") ?? 1));

const apiKey = process.env.OPENAI_API_KEY;
const model = process.env.OPENAI_MODEL;
if (!apiKey || !model) {
  console.error(".env.local 에 OPENAI_API_KEY, OPENAI_MODEL 이 필요해요.");
  process.exit(1);
}
const client = new OpenAI({ apiKey, timeout: TOTAL_BUDGET_MS, maxRetries: 0 });

const allCases = JSON.parse(
  fs.readFileSync(path.join(ROOT, "tests/cases.json"), "utf8"),
) as Case[];
const cases = only ? allCases.filter((c) => only.includes(c.id)) : allCases;

// ── 한 예시 실행: route.ts 와 같은 순서 (서버 가리기 → 에이전트 → 검문) ──
async function runCase(c: Case): Promise<Outcome> {
  const base = {
    id: c.id,
    label: c.label,
    tricky: !!c.tricky,
    types: c.types,
    text: c.text,
    expectedStage: c.stage,
  };
  const original = maskSensitive(c.text);
  const started = Date.now();
  try {
    const { raw, records, toolCalls } = await runAnalysisAgent({
      client,
      model: model!,
      text: original,
      onProgress: () => {},
    });
    const ms = Date.now() - started;
    const result = verifyAnalysis(original, raw, records);

    // 검문에서 걸러진 인용 세기
    const body = squash(original);
    const rawSignals = (raw as { signals?: unknown[] })?.signals ?? [];
    const hallucinated: string[] = [];
    let badTypes = 0;
    const seen = new Set<string>();
    let duplicates = 0;
    const short: string[] = [];
    for (const s of rawSignals as { type?: string; quote?: string }[]) {
      if (!(SIGNAL_TYPES as readonly string[]).includes(s?.type ?? "")) {
        badTypes++;
        continue;
      }
      const q = squash(s?.quote ?? "");
      if (!q || !body.includes(q)) hallucinated.push(s?.quote ?? "");
      else if (isTooShortQuote(q)) {
        const shown = result.signals.find(
          (r) => r.type === s.type && r.quote.includes(q),
        )?.quote;
        short.push(`${s.type}: “${q}” → “${shown ?? "(중복이라 버림)"}”`);
      } else if (seen.has(q)) duplicates++;
      else seen.add(q);
    }

    return {
      ...base,
      ms,
      verdict: result.verdict,
      flagged: result.verdict === VERDICTS.RISK_FOUND,
      foundTypes: [...new Set(result.signals.map((s) => s.type))],
      signals: result.signals,
      facts: result.facts.map((f) => ({
        tool: f.tool,
        name: f.name,
        status: f.status,
      })),
      toolCalls,
      rawSignals: rawSignals.length,
      hallucinatedQuotes: hallucinated,
      duplicateQuotes: duplicates,
      shortQuotes: short,
      badTypes,
      stage: result.stage?.stage ?? null,
      stageQuote: result.stage?.quote,
      rawStage: (raw as { stage?: { stage?: string } })?.stage?.stage,
    };
  } catch (err) {
    return {
      ...base,
      ms: Date.now() - started,
      error: err instanceof Error ? `${err.name}: ${err.message}` : "Unknown",
    };
  }
}

async function runAll(): Promise<Outcome[]> {
  const out: Outcome[] = new Array(cases.length);
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < cases.length) {
      const i = next++;
      const o = await runCase(cases[i]);
      out[i] = o;
      done++;
      const mark = o.error ? "오류" : o.flagged ? "위험 신호 발견" : "미발견";
      const ok =
        o.error === undefined && o.flagged === (o.label === "scam") ? "O" : "X";
      console.log(
        `[${String(done).padStart(2)}/${cases.length}] ${ok} ${o.id.padEnd(10)} ${mark} (${(o.ms / 1000).toFixed(1)}초)`,
      );
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  return out;
}

// ── 계산 ──
const pct = (n: number, d: number) =>
  d === 0 ? "-" : `${((n / d) * 100).toFixed(1)}% (${n}/${d})`;
const sec = (ms: number) => `${(ms / 1000).toFixed(1)}초`;
const quantile = (xs: number[], q: number) => {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};
const preview = (t: string, n = 40) => {
  const one = t.replace(/\s+/g, " ").trim();
  return one.length > n ? `${one.slice(0, n)}…` : one;
};
const cell = (t: string) => t.replace(/\|/g, "\\|");

function report(outcomes: Outcome[]): string {
  const ok = outcomes.filter((o) => !o.error);
  const scams = ok.filter((o) => o.label === "scam");
  const normals = ok.filter((o) => o.label === "normal");
  const tricky = normals.filter((o) => o.tricky);
  const plain = normals.filter((o) => !o.tricky);
  const errors = outcomes.filter((o) => o.error);

  const caught = scams.filter((o) => o.flagged).length;
  const falseAlarms = normals.filter((o) => o.flagged).length;
  const hallucinated = ok.reduce(
    (n, o) => n + (o.hallucinatedQuotes?.length ?? 0),
    0,
  );
  const rawTotal = ok.reduce((n, o) => n + (o.rawSignals ?? 0), 0);
  const duplicates = ok.reduce((n, o) => n + (o.duplicateQuotes ?? 0), 0);
  const badTypes = ok.reduce((n, o) => n + (o.badTypes ?? 0), 0);
  const shortTotal = ok.reduce((n, o) => n + (o.shortQuotes?.length ?? 0), 0);
  const times = ok.map((o) => o.ms);
  const avg = times.reduce((a, b) => a + b, 0) / Math.max(1, times.length);
  const avgTools =
    ok.reduce((n, o) => n + (o.toolCalls ?? 0), 0) / Math.max(1, ok.length);

  const L: string[] = [];
  L.push("# 멈칫 성능 평가");
  L.push("");
  L.push(
    `- 실행: ${new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}`,
  );
  L.push(`- 모델: \`${model}\``);
  L.push(
    `- 예시: ${outcomes.length}개 (사기 ${outcomes.filter((o) => o.label === "scam").length}, 정상 ${outcomes.filter((o) => o.label === "normal").length}, 그중 헷갈리는 정상 ${outcomes.filter((o) => o.tricky).length})${only ? " — 일부만 실행" : ""}`,
  );
  L.push(`- 동시 실행: ${concurrency}개`);
  L.push("");
  L.push("## 요약");
  L.push("");
  L.push("| 지표 | 값 |");
  L.push("|---|---|");
  L.push(
    `| 사기 탐지율 (사기 중 '위험 신호 발견') | ${pct(caught, scams.length)} |`,
  );
  L.push(
    `| 오경보율 (정상 중 '위험 신호 발견') | ${pct(falseAlarms, normals.length)} |`,
  );
  L.push(
    `| └ 일반 정상 | ${pct(plain.filter((o) => o.flagged).length, plain.length)} |`,
  );
  L.push(
    `| └ 헷갈리는 정상 | ${pct(tricky.filter((o) => o.flagged).length, tricky.length)} |`,
  );
  L.push(
    `| 인용 환각 수 (원문에 없어 검문에서 버린 인용) | ${hallucinated}개 (AI가 낸 신호 ${rawTotal}개 중) |`,
  );
  L.push(`| 중복이라 버린 인용 | ${duplicates}개 |`);
  L.push(
    `| 짧아서 줄 전체로 늘린 인용 (공백 빼고 5글자 미만) | ${shortTotal}개 |`,
  );
  L.push(`| 없는 유형이라 버린 신호 | ${badTypes}개 |`);
  L.push(
    `| 응답 시간 (평균 / 중간값 / 상위 10% / 최대) | ${sec(avg)} / ${sec(quantile(times, 0.5))} / ${sec(quantile(times, 0.9))} / ${sec(Math.max(0, ...times))} |`,
  );
  L.push(`| 평균 도구 호출 | ${avgTools.toFixed(1)}번 |`);
  L.push(`| 오류 (시간 초과·AI 실패, 위 비율에서 제외) | ${errors.length}개 |`);
  const staged = ok.filter((o) => o.expectedStage);
  const stageRight = staged.filter((o) => o.stage === o.expectedStage).length;
  L.push(
    `| 진행 단계 맞춤 (정답 단계를 붙인 사기 중) | ${pct(stageRight, staged.length)} |`,
  );
  L.push(
    `| 정상 메시지에 단계가 나감 | ${normals.filter((o) => o.stage).length}개 |`,
  );
  L.push("");

  if (staged.length > 0) {
    L.push("## 진행 단계");
    L.push("");
    L.push("| id | 정답 단계 | 화면 단계 | AI 원래 단계 | 근거 인용 |");
    L.push("|---|---|---|---|---|");
    for (const o of staged) {
      const mark = o.stage === o.expectedStage ? "" : " ✗";
      L.push(
        `| ${o.id} | ${o.expectedStage} | ${o.stage ?? "(없음)"}${mark} | ${o.rawStage ?? "-"} | ${(o.stageQuote ?? "").replace(/\|/g, "\\|")} |`,
      );
    }
    L.push("");
  }

  // 금감원 등 실제 문구(id가 fss- 로 시작)만 따로
  const real = outcomes.filter((o) => o.id.startsWith("fss-"));
  if (real.length > 0) {
    const rs = real.filter((o) => !o.error && o.label === "scam");
    const rn = real.filter((o) => !o.error && o.label === "normal");
    L.push("## 금감원 실제 문구");
    L.push("");
    L.push(
      `사기 탐지율 ${pct(rs.filter((o) => o.flagged).length, rs.length)} · 오경보율 ${pct(rn.filter((o) => o.flagged).length, rn.length)}`,
    );
    L.push("");
    L.push("| id | 정답 | 결과 | 정답 유형 | 찾은 유형 | 메시지 앞부분 |");
    L.push("|---|---|---|---|---|---|");
    for (const o of real) {
      const right = !o.error && o.flagged === (o.label === "scam");
      L.push(
        `| ${o.id} | ${o.label === "scam" ? "사기" : "정상"} | ${o.error ? "오류" : right ? "맞음" : "틀림"} | ${o.types.join(", ") || "-"} | ${o.foundTypes?.join(", ") || "-"} | ${cell(preview(o.text))} |`,
      );
    }
    L.push("");
  }

  L.push("## 유형별 탐지율");
  L.push("");
  L.push(
    "그 유형이 들어 있는 사기 예시 중, AI가 그 유형 신호를 실제로 찾은 비율. '잘못 붙임'은 정답에 없는 예시(정상 포함)에 그 유형을 붙인 횟수.",
  );
  L.push("");
  L.push("| 유형 | 탐지율 | 잘못 붙임 |");
  L.push("|---|---|---|");
  for (const t of SIGNAL_TYPES) {
    const has = scams.filter((o) => o.types.includes(t));
    const hit = has.filter((o) => o.foundTypes?.includes(t)).length;
    const wrong = ok.filter(
      (o) => !o.types.includes(t) && o.foundTypes?.includes(t),
    ).length;
    L.push(`| ${t} | ${pct(hit, has.length)} | ${wrong} |`);
  }
  L.push("");

  const missed = scams.filter((o) => !o.flagged);
  L.push(`## 놓친 사기 (${missed.length}개)`);
  L.push("");
  if (missed.length === 0) L.push("없음");
  else {
    L.push("| id | 정답 유형 | 메시지 앞부분 |");
    L.push("|---|---|---|");
    for (const o of missed)
      L.push(`| ${o.id} | ${o.types.join(", ")} | ${cell(preview(o.text))} |`);
  }
  L.push("");

  const partial = scams.filter(
    (o) => o.flagged && o.types.some((t) => !o.foundTypes?.includes(t)),
  );
  L.push(`## 잡았지만 유형 일부를 놓친 사기 (${partial.length}개)`);
  L.push("");
  if (partial.length === 0) L.push("없음");
  else {
    L.push("| id | 놓친 유형 | 찾은 유형 |");
    L.push("|---|---|---|");
    for (const o of partial)
      L.push(
        `| ${o.id} | ${o.types.filter((t) => !o.foundTypes?.includes(t)).join(", ")} | ${o.foundTypes?.join(", ")} |`,
      );
  }
  L.push("");

  const wrongly = normals.filter((o) => o.flagged);
  L.push(`## 잘못 잡은 정상 (${wrongly.length}개)`);
  L.push("");
  if (wrongly.length === 0) L.push("없음");
  else {
    L.push("| id | 헷갈리는 예시 | 메시지 앞부분 | 붙인 유형 · 인용 |");
    L.push("|---|---|---|---|");
    for (const o of wrongly)
      L.push(
        `| ${o.id} | ${o.tricky ? "예" : ""} | ${cell(preview(o.text))} | ${cell(
          (o.signals ?? []).map((s) => `${s.type} · “${s.quote}”`).join("<br>"),
        )} |`,
      );
  }
  L.push("");

  const halluc = ok.filter((o) => (o.hallucinatedQuotes?.length ?? 0) > 0);
  L.push(`## 인용 환각 (${hallucinated}개)`);
  L.push("");
  if (halluc.length === 0) L.push("없음");
  else {
    L.push("| id | 버린 인용 |");
    L.push("|---|---|");
    for (const o of halluc)
      L.push(
        `| ${o.id} | ${cell(o.hallucinatedQuotes!.map((q) => `“${q}”`).join("<br>"))} |`,
      );
  }
  L.push("");

  const shorts = ok.filter((o) => (o.shortQuotes?.length ?? 0) > 0);
  L.push(`## 짧은 인용 늘리기 (${shortTotal}개)`);
  L.push("");
  if (shorts.length === 0) L.push("없음");
  else {
    L.push("| id | AI가 낸 짧은 인용 → 화면에 보일 인용 |");
    L.push("|---|---|");
    for (const o of shorts)
      L.push(`| ${o.id} | ${cell(o.shortQuotes!.join("<br>"))} |`);
  }
  L.push("");

  if (errors.length > 0) {
    L.push(`## 오류 (${errors.length}개)`);
    L.push("");
    L.push("| id | 오류 |");
    L.push("|---|---|");
    for (const o of errors) L.push(`| ${o.id} | ${cell(o.error ?? "")} |`);
    L.push("");
  }
  return L.join("\n");
}

async function main() {
  const outcomes = await runAll();
  const dir = path.join(ROOT, "reports");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "evaluation.md"), report(outcomes) + "\n");
  fs.writeFileSync(
    path.join(dir, "evaluation-raw.json"),
    JSON.stringify(
      { model, ranAt: new Date().toISOString(), outcomes },
      null,
      2,
    ) + "\n",
  );
  console.log("\n저장: reports/evaluation.md, reports/evaluation-raw.json");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
