import "server-only";
import { callDataGoKr, logLookupError } from "./client";
import { kstDate, recentWeekdays } from "./dates";
import { nameVariants, pickSimilar } from "./normalize";
import type { FinancialCompany, LookupResult } from "./types";

// 금융회사기본정보: fncoNm은 포함 검색, beginBasDt는 무시되므로 basDt를 꼭 지정한다
const URL =
  "https://apis.data.go.kr/1160100/service/GetFnCoBasiInfoService/getFnCoOutl";
const SOURCE = "금융위원회_금융회사기본정보";
const ADVISORY_SOURCE = "금융위원회_금융회사기본정보(투자자문·투자일임사)";
/**
 * 기준일을 찾을 때 물어볼 평일 묶음 (데이터는 영업일에만 생긴다).
 * 먼저 최근 평일 3일을 동시에, 없으면(연휴 등) 그 앞 평일 7일을 동시에 묻는다.
 * 한꺼번에 많이 보내면 배포 서버에서 공공데이터포털 요청이 실패해서 묶음을 작게 나눈다.
 */
const PROBE_BATCHES = [3, 7];
const LATEST_DATE_TTL = 6 * 60 * 60 * 1000;
/** 더 최근 날짜 확인이 실패해 한 날 앞선 기준일을 골랐을 때는 짧게만 기억한다 */
const UNSURE_DATE_TTL = 10 * 60 * 1000;
const ADVISORY_TTL = 24 * 60 * 60 * 1000;

type Raw = Record<string, string>;

const toCompany = (it: Raw): FinancialCompany => ({
  name: it.fncoNm ?? "",
  representative: it.fncoRprNm ?? "",
  market: it.corpRegMrktDcdNm ?? "",
  homepage: it.fncoHmpgUrl ?? "",
  phone: it.fncoTlno ?? "",
  basDt: it.basDt ?? "",
});

// ── 데이터가 있는 가장 최근 기준일 (서버 메모리 6시간) ─────────
// 기준일 다음 영업일 오후에 갱신되므로 최근 며칠을 거슬러 찾는다.
// 하루씩 차례로 물으면 한 번에 1.7초쯤 걸려 주말·연휴 뒤에 도구 시간(9초)을 넘기므로 작은 묶음으로 동시에 묻는다.
// 금융회사·투자자문사 조회가 동시에 불려도 기준일 찾기는 한 번만 한다 (진행 중인 찾기를 같이 기다린다).
let latestDate: { value: string; expires: number } | null = null;
let latestPending: Promise<string> | null = null;

async function findLatestBasDt(): Promise<string> {
  let firstError: unknown = null;
  const weekdays = recentWeekdays(PROBE_BATCHES.reduce((a, b) => a + b, 0));
  let start = 0;
  for (const size of PROBE_BATCHES) {
    const days = weekdays.slice(start, start + size);
    start += size;
    const results = await Promise.allSettled(
      days.map((d) =>
        callDataGoKr(URL, { basDt: kstDate(d), numOfRows: "1", pageNo: "1" }),
      ),
    );
    let unsure = false; // 더 최근 날짜 중 확인 못 한 날이 있었는지
    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      if (r.status === "rejected") {
        firstError ??= r.reason;
        unsure = true;
        continue;
      }
      if (r.value.totalCount > 0) {
        const value = kstDate(days[i]);
        latestDate = {
          value,
          expires: Date.now() + (unsure ? UNSURE_DATE_TTL : LATEST_DATE_TTL),
        };
        return value;
      }
    }
  }
  throw firstError ?? new Error("최근 기준일 데이터 없음");
}

async function getLatestBasDt(): Promise<string> {
  if (latestDate && latestDate.expires > Date.now()) return latestDate.value;
  latestPending ??= findLatestBasDt().finally(() => {
    latestPending = null;
  });
  return latestPending;
}

/** 금융회사기본정보에서 금융회사명으로 조회 */
export async function findFinancialCompany(
  name: string,
): Promise<LookupResult<FinancialCompany>> {
  const q = name.trim();
  try {
    const basDt = await getLatestBasDt();
    // 공공데이터는 'NH투자증권'을 '엔에이치투자증권(주)'처럼 적기도 해서 바꿔 적은 이름도 함께 찾는다
    const responses = await Promise.all(
      nameVariants(q).map((v) =>
        callDataGoKr(URL, { basDt, fncoNm: v, numOfRows: "100", pageNo: "1" }),
      ),
    );
    const byName = new Map<string, FinancialCompany>();
    for (const it of responses.flatMap((r) => r.items))
      byName.set(it.fncoNm, toCompany(it));
    const items = pickSimilar(q, [...byName.values()], (c) => [c.name]);
    return {
      status: items.length > 0 ? "found" : "not_found",
      items,
      source: SOURCE,
      basDt,
    };
  } catch (err) {
    logLookupError(SOURCE, err);
    return { status: "error", items: [], source: SOURCE, basDt: "" };
  }
}

// ── 투자자문사 목록 (서버 메모리 24시간) ───────────────────────
// 투자자문사 전용 API(GetInveAdviCompInfoService)는 폐기되어, 금융회사기본정보 하루 목록 중
// 이름에 '투자자문'·'투자일임'이 들어간 회사를 투자자문사 목록으로 쓴다. 완전한 명단이 아니다.
let advisoryCache: {
  basDt: string;
  list: FinancialCompany[];
  expires: number;
} | null = null;

async function getAdvisoryList() {
  if (advisoryCache && advisoryCache.expires > Date.now()) return advisoryCache;
  const basDt = await getLatestBasDt();
  const lists = await Promise.all(
    ["투자자문", "투자일임"].map((kw) =>
      callDataGoKr(URL, { basDt, fncoNm: kw, numOfRows: "1000", pageNo: "1" }),
    ),
  );
  const byName = new Map<string, FinancialCompany>();
  for (const { items } of lists)
    for (const it of items) byName.set(it.fncoNm, toCompany(it));
  advisoryCache = {
    basDt,
    list: [...byName.values()],
    expires: Date.now() + ADVISORY_TTL,
  };
  return advisoryCache;
}

/** 투자자문사 목록 전체를 받아(24시간 캐시) 이름으로 찾는다 */
export async function findAdvisoryFirm(
  name: string,
): Promise<LookupResult<FinancialCompany>> {
  try {
    const { basDt, list } = await getAdvisoryList();
    const items = pickSimilar(name.trim(), list, (c) => [c.name]);
    return {
      status: items.length > 0 ? "found" : "not_found",
      items,
      source: ADVISORY_SOURCE,
      basDt,
    };
  } catch (err) {
    logLookupError(ADVISORY_SOURCE, err);
    return { status: "error", items: [], source: ADVISORY_SOURCE, basDt: "" };
  }
}
