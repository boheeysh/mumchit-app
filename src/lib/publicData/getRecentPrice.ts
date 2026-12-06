import "server-only";
import { callDataGoKr, logLookupError } from "./client";
import { kstDate } from "./dates";
import { nameVariants, pickSimilar } from "./normalize";
import type { LookupResult, StockPrice } from "./types";

const URL =
  "https://apis.data.go.kr/1160100/GetStockSecuritiesInfoService_V2/getStockPriceInfo_V2";
const SOURCE = "금융위원회_주식시세정보";
const DAYS = 10;

const num = (s: string | undefined) => {
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
};

/** 주식시세정보에서 최근 10일 안의 가장 최근 기준일 종가와 등락률(fltRt) */
export async function getRecentPrice(
  name: string,
): Promise<LookupResult<StockPrice>> {
  const begin = kstDate(DAYS);
  const end = kstDate(0);
  const q = name.trim();
  try {
    const common = { beginBasDt: begin, numOfRows: "500", pageNo: "1" };
    // 종목명이 정확히 같은 것부터, 없으면 포함 검색. 바꿔 적은 이름(NH ↔ 엔에이치)도 함께 찾는다
    const variants = nameVariants(q);
    const search = async (param: "itmsNm" | "likeItmsNm") =>
      (
        await Promise.all(
          variants.map((v) => callDataGoKr(URL, { ...common, [param]: v })),
        )
      ).flatMap((r) => r.items);
    let raw = await search("itmsNm");
    if (raw.length === 0) raw = await search("likeItmsNm");

    const latest = new Map<string, StockPrice>();
    for (const it of raw) {
      const p: StockPrice = {
        name: it.itmsNm ?? "",
        code: it.srtnCd ?? "",
        market: it.mrktCtg ?? "",
        close: num(it.clpr),
        change: num(it.vs),
        changeRate: num(it.fltRt),
        basDt: it.basDt ?? "",
      };
      const key = it.isinCd || p.code || p.name;
      const prev = latest.get(key);
      if (!prev || p.basDt > prev.basDt) latest.set(key, p);
    }

    const items = pickSimilar(q, [...latest.values()], (p) => [p.name]);
    return {
      status: items.length > 0 ? "found" : "not_found",
      items,
      source: SOURCE,
      basDt: items.length > 0 ? items[0].basDt : `${begin}~${end}`,
    };
  } catch (err) {
    logLookupError(SOURCE, err);
    return { status: "error", items: [], source: SOURCE, basDt: "" };
  }
}
