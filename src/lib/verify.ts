// 서버 쪽 검문: AI 응답을 그대로 믿지 않는다.
import {
  CLAIM_KINDS,
  REQUESTED_ACTIONS,
  SCAM_STAGES,
  SIGNAL_TYPES,
  type AnalysisResult,
  type Claim,
  type RequestedAction,
  type ScamStage,
  type Signal,
  type StageInfo,
} from "./analysis";
import { VERDICTS, type VerdictLabel } from "./verdict";
import { buildFacts, type ToolRecord } from "./facts";
import { normalizeName } from "./publicData/normalize";
import { SAFE_SIGNAL_EXPLAIN, hasForbiddenPhrase } from "./guard";

/** 공백(줄바꿈 포함)을 한 칸으로 정리 */
export const squash = (s: string) => s.replace(/\s+/g, " ").trim();

/** 근거 인용의 최소 길이 (공백 빼고 글자 수). 이보다 짧으면 원문에서 그 인용이 든 줄 전체로 늘린다 */
export const MIN_QUOTE_CHARS = 5;
/** 줄 전체로 늘릴 때 그 줄의 최대 길이. 더 길면 짧은 인용을 그대로 둔다 */
export const MAX_EXPANDED_CHARS = 80;
export const isTooShortQuote = (quote: string) =>
  quote.replace(/\s/g, "").length < MIN_QUOTE_CHARS;

const isString = (v: unknown): v is string => typeof v === "string";
const includesNormalized = (haystack: string, needle: string) => {
  const n = squash(needle);
  return n.length > 0 && haystack.includes(n);
};

/**
 * 짧은 인용('수령하며' 등)을 원문에서 그것이 든 줄 전체로 늘린다.
 * 늘린 줄도 원문 그대로라 절대 원칙 3을 지킨다.
 * 맞는 줄이 없거나, 줄이 너무 길거나, 다른 신호가 이미 쓰는 인용이면 그대로 둔다 (유형을 잃지 않도록)
 */
export function expandShortQuote(
  original: string,
  quote: string,
  taken: Set<string>,
): string {
  if (!isTooShortQuote(quote)) return quote;
  const line = original
    .split(/\r?\n/)
    .map(squash)
    .find((l) => l.includes(quote));
  if (!line || line === quote) return quote;
  if (line.length > MAX_EXPANDED_CHARS || taken.has(line)) return quote;
  return line;
}

/** quote가 원문에 실제로 있는 신호만 남긴다 (절대 원칙 3). 짧은 인용은 줄 전체로 늘리고, 같은 인용은 하나만 */
export function verifySignals(original: string, signals: unknown): Signal[] {
  if (!Array.isArray(signals)) return [];
  const body = squash(original);
  const valid = signals.filter(
    (s) =>
      s &&
      isString(s.type) &&
      isString(s.quote) &&
      isString(s.explain) &&
      (SIGNAL_TYPES as readonly string[]).includes(s.type) &&
      includesNormalized(body, s.quote),
  ) as { type: string; quote: string; explain: string }[];

  // 늘린 줄이 다른 신호의 인용과 겹쳐 중복으로 버려지지 않도록, 원래 인용을 먼저 모두 잡아 둔다
  const taken = new Set(valid.map((s) => squash(s.quote)));
  const seen = new Set<string>();
  const out: Signal[] = [];
  for (const s of valid) {
    const short = squash(s.quote);
    const key = expandShortQuote(original, short, taken);
    if (seen.has(key)) continue;
    seen.add(key);
    if (key !== short) taken.add(key);
    out.push({
      type: s.type as Signal["type"],
      quote: key,
      // 설명에 안전 판정·투자 조언이 섞이면 고정 문장으로 바꾼다 (절대 원칙 1·2)
      explain:
        hasForbiddenPhrase(s.explain) || !s.explain.trim()
          ? SAFE_SIGNAL_EXPLAIN
          : s.explain.trim(),
    });
  }
  return out;
}

/** 이름이 원문에 있는 주장만 남긴다 (없는 회사를 조회하지 않도록) */
export function verifyClaims(original: string, claims: unknown): Claim[] {
  if (!Array.isArray(claims)) return [];
  const body = squash(original);
  return claims.filter(
    (c): c is Claim =>
      !!c &&
      (CLAIM_KINDS as readonly string[]).includes(c.kind) &&
      isString(c.name) &&
      isString(c.detail) &&
      includesNormalized(body, c.name),
  );
}

export function verifyActions(actions: unknown): RequestedAction[] {
  if (!Array.isArray(actions)) return [];
  return [
    ...new Set(
      actions.filter((a): a is RequestedAction =>
        (REQUESTED_ACTIONS as readonly string[]).includes(a),
      ),
    ),
  ];
}

/** 진행 단계: 위험 신호가 있고, 근거 인용이 원문에 실제로 있을 때만 남긴다 (절대 원칙 3) */
export function verifyStage(
  original: string,
  stage: unknown,
  signals: Signal[],
): StageInfo | null {
  if (signals.length === 0 || !stage || typeof stage !== "object") return null;
  const s = stage as Record<string, unknown>;
  if (!isString(s.stage) || !isString(s.quote)) return null;
  if (!(SCAM_STAGES as readonly string[]).includes(s.stage)) return null;
  if (!includesNormalized(squash(original), s.quote)) return null;
  const quote = expandShortQuote(original, squash(s.quote), new Set());
  return { stage: s.stage as ScamStage, quote };
}

/** 결과 등급은 AI가 아니라 코드가 정한다 (절대 원칙 1) */
export function decideVerdict(signals: Signal[]): VerdictLabel {
  return signals.length > 0 ? VERDICTS.RISK_FOUND : VERDICTS.NO_RISK_FOUND;
}

/**
 * AI 최종 출력을 검문한다.
 * records는 서버가 실제로 실행한 도구 기록이다: facts의 상태·출처·기준일은 여기서만 나온다.
 */
export function verifyAnalysis(
  original: string,
  raw: unknown,
  records: ToolRecord[] = [],
): AnalysisResult {
  const r = (raw ?? {}) as Record<string, unknown>;
  const signals = verifySignals(original, r.signals);
  return {
    verdict: decideVerdict(signals),
    signals,
    claims: verifyClaims(original, r.claims),
    requested_actions: verifyActions(r.requested_actions),
    facts: buildFacts(r.facts, records, original),
    stage: verifyStage(original, r.stage, signals),
  };
}

/** 도구에 넘길 이름이 원문에 실제로 있는지 (공백·(주) 등을 지우고 비교) */
export function nameInText(original: string, name: string): boolean {
  const n = normalizeName(name);
  return n.length > 0 && normalizeName(original).includes(n);
}
