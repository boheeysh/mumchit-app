// 사실 확인 결과는 AI 말이 아니라 도구 실행 기록으로 만든다.
// 상태·결과 문장·출처·기준일·링크는 모두 여기서 실행 기록을 보고 정한다. AI가 쓴 것은 claim·explain뿐이다.
import {
  TOOL_NAMES,
  type Fact,
  type FactStatus,
  type RawFact,
  type ToolName,
} from "./analysis";
import { fineFinancialCompanyUrl, fineSimilarAdvisoryUrl } from "./fine";
import { SAFE_FACT_EXPLAIN, hasForbiddenPhrase } from "./guard";
import { sameName } from "./publicData/normalize";
import { VASP_NOTICE_URL } from "./publicData/vaspList";
import type {
  CryptoExchange,
  FinancialCompany,
  ListedStock,
  LookupResult,
  StockPrice,
} from "./publicData/types";

/** 서버가 실제로 실행한 도구 한 번의 기록 */
export type ToolRecord = {
  tool: ToolName;
  name: string;
  result: LookupResult<unknown>;
};

const STATUS_LABEL: Record<FactStatus, string> = {
  found: "확인됨",
  not_found: "목록에서 확인되지 않았어요",
  error: "확인하지 못했어요",
};

const STOCK_TOOLS: ToolName[] = ["check_listed_stock", "get_recent_price"];

const NOT_FOUND_EXPLAIN = {
  company:
    "목록에 없다고 바로 사기라는 뜻은 아니에요. 아래 파인에서 이름으로 한 번 더 확인해 보세요.",
  stock:
    "상장된 종목은 보통 이 목록에 나와요. 이름이 조금 다를 수도 있어요. 비상장 주식을 권유받았다면 금감원 1332에 먼저 물어보세요.",
};
const ERROR_EXPLAIN =
  "지금은 공공데이터에 연결하지 못했어요. 잠시 후 다시 확인하거나 파인에서 직접 조회해 보세요.";
const IMPERSONATION_NOTE =
  "이름이 같아도 사칭일 수 있어요. 파인에 나온 연락처와 비교해 보세요.";

// 가상자산 거래소: 목록은 금융정보분석원 공지라서 파인 대신 그 공지로 안내한다
const CRYPTO_NOT_FOUND_EXPLAIN =
  "국내에서 가상자산 거래소·지갑 영업을 하려면 금융정보분석원에 신고해야 해요. 목록에 없다고 바로 사기라는 뜻은 아니지만, 이름이 조금 다를 수 있으니 아래 신고 현황을 확인하고 가입·송금 전에 1332에 물어보세요.";
const CRYPTO_FOUND_NOTE =
  "진짜 거래소 이름을 빌린 가짜 사이트·앱이 있고, 진짜 거래소에서 산 코인을 상대 지갑으로 보내게 하는 수법도 있어요. 링크로 받은 사이트 말고 공식 앱에서 직접 확인하세요.";

/** 20261203 → 2026.12.03, 20261124~20261204 → 2026.11.24~2026.12.04 */
export function formatBasDt(basDt: string): string {
  return basDt
    .split("~")
    .map((d) =>
      /^\d{8}$/.test(d)
        ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6, 8)}`
        : d,
    )
    .join("~");
}

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
const signed = (n: number) => `${n > 0 ? "+" : ""}${n}%`;
/** 표기만 다른 같은 이름 (NH투자증권 = 엔에이치투자증권(주)) */
const same = sameName;

/** 도구 결과로 '확인 결과' 문장을 만든다 (숫자는 여기서만 나온다) */
function resultText(rec: ToolRecord): string {
  const { tool, name, result } = rec;
  if (tool === "check_crypto_exchange") {
    const v = result.items[0] as CryptoExchange | undefined;
    if (!v) return "";
    return v.match === "exact"
      ? `신고된 가상자산사업자 목록에 ‘${v.name}’ 이름이 있어요`
      : `목록에 이름 일부가 겹치는 곳이 있어요: ‘${v.name}’. 상대가 말한 곳과 같은 곳인지 꼭 확인하세요`;
  }
  if (result.status !== "found") return "";
  if (tool === "check_listed_stock") {
    const s = result.items[0] as ListedStock;
    const label =
      same(s.name, name) || same(s.corpName, name)
        ? "상장 종목"
        : "이름이 비슷한 상장 종목";
    return `${s.market} ${label} ‘${s.name}’(${s.code})`;
  }
  if (tool === "get_recent_price") {
    const p = result.items[0] as StockPrice;
    const prefix = same(p.name, name) ? "" : "이름이 비슷한 종목 ";
    return `${prefix}‘${p.name}’ 최근 종가 ${won(p.close)}, 전일보다 ${signed(p.changeRate)} (${formatBasDt(p.basDt)})`;
  }
  const c = result.items[0] as FinancialCompany;
  const list =
    tool === "check_advisory_firm"
      ? "투자자문·투자일임사 목록"
      : "금융회사 목록";
  return same(c.name, name)
    ? `${list}에 ‘${c.name}’ 이름이 있어요`
    : `${list}에 이름이 비슷한 ‘${c.name}’이 있어요`;
}

function linksFor(tool: ToolName, name: string): Fact["links"] {
  if (tool === "check_crypto_exchange") {
    return [{ label: "금융정보분석원 신고 현황 보기", href: VASP_NOTICE_URL }];
  }
  if (tool === "check_financial_company") {
    return [
      {
        label: "파인에서 금융회사 조회하기",
        href: fineFinancialCompanyUrl(name),
      },
    ];
  }
  if (tool === "check_advisory_firm") {
    return [
      {
        label: "파인에서 투자자문사 조회하기",
        href: fineFinancialCompanyUrl(name),
      },
      {
        label: "유사투자자문업자로 조회하기",
        href: fineSimilarAdvisoryUrl(name),
      },
    ];
  }
  return []; // 종목은 파인 조회 대상이 아니다 → 설명에서 1332를 안내한다
}

function explainFor(rec: ToolRecord, aiExplain: string): string {
  const isStock = STOCK_TOOLS.includes(rec.tool);
  const isCrypto = rec.tool === "check_crypto_exchange";
  if (rec.result.status === "not_found") {
    if (isCrypto) return CRYPTO_NOT_FOUND_EXPLAIN;
    return isStock ? NOT_FOUND_EXPLAIN.stock : NOT_FOUND_EXPLAIN.company;
  }
  if (rec.result.status === "error") return ERROR_EXPLAIN;
  // 안전 판정·투자 조언이 섞이면 버린다 (절대 원칙 1·2)
  const base =
    aiExplain.trim() && !hasForbiddenPhrase(aiExplain)
      ? aiExplain.trim()
      : SAFE_FACT_EXPLAIN;
  if (isCrypto) return `${base} ${CRYPTO_FOUND_NOTE}`;
  return isStock ? base : `${base} ${IMPERSONATION_NOTE}`;
}

const squash = (t: string) => t.replace(/\s+/g, " ").trim();

/** '상대의 말': 금지 표현이 있으면 원문을 그대로 옮긴 경우에만 쓴다 */
function claimFor(rec: ToolRecord, aiClaim: string, original: string): string {
  const c = aiClaim.trim();
  const fallback = `상대가 ‘${rec.name}’ 이름을 말했어요`;
  if (!c) return fallback;
  if (hasForbiddenPhrase(c) && !squash(original).includes(squash(c)))
    return fallback;
  return c;
}

function toFact(
  rec: ToolRecord,
  claim: string,
  aiExplain: string,
  original: string,
): Fact {
  const status = rec.result.status;
  const showLinks = !STOCK_TOOLS.includes(rec.tool);
  return {
    claim: claimFor(rec, claim, original),
    tool: rec.tool,
    name: rec.name,
    status,
    statusLabel: STATUS_LABEL[status],
    result: resultText(rec),
    explain: explainFor(rec, aiExplain),
    source: (rec.result.source || "").replace(/_/g, " "),
    basDt: formatBasDt(rec.result.basDt),
    links: showLinks ? linksFor(rec.tool, rec.name) : [],
  };
}

const isRawFact = (f: unknown): f is RawFact => {
  const o = f as Record<string, unknown>;
  return (
    !!o &&
    typeof o.claim === "string" &&
    typeof o.name === "string" &&
    typeof o.explain === "string" &&
    (TOOL_NAMES as readonly string[]).includes(o.tool as string)
  );
};

/**
 * AI가 쓴 facts와 실제 실행 기록을 짝짓는다.
 * - 실행 기록이 없는 fact는 버린다 (AI가 조회한 척 지어낸 것)
 * - 실행했는데 AI가 언급하지 않은 기록은 서버가 항목을 만든다
 */
export function buildFacts(
  rawFacts: unknown,
  records: ToolRecord[],
  original = "",
): Fact[] {
  const used = new Set<number>();
  const facts: Fact[] = [];

  for (const f of Array.isArray(rawFacts) ? rawFacts.filter(isRawFact) : []) {
    let idx = records.findIndex(
      (r, i) => !used.has(i) && r.tool === f.tool && same(r.name, f.name),
    );
    if (idx < 0) {
      // 이름 표기가 조금 다를 때: 같은 도구 기록이 하나만 남아 있으면 그것과 짝짓는다
      const left = records.flatMap((r, i) =>
        !used.has(i) && r.tool === f.tool ? [i] : [],
      );
      if (left.length === 1) idx = left[0];
    }
    if (idx < 0) continue;
    used.add(idx);
    facts.push(toFact(records[idx], f.claim, f.explain, original));
  }

  records.forEach((r, i) => {
    if (!used.has(i)) facts.push(toFact(r, "", "", original));
  });
  return facts;
}
