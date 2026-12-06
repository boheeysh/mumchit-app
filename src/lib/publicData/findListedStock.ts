import "server-only";
import { callDataGoKr, logLookupError } from "./client";
import { kstDate } from "./dates";
import { nameVariants, pickSimilar } from "./normalize";
import type { ListedStock, LookupResult } from "./types";

const URL =
  "https://apis.data.go.kr/1160100/GetKrxListedInfoService_V2/getItemInfo_V2";
const SOURCE = "금융위원회_KRX상장종목정보";
const DAYS = 10;

/** KRX상장종목정보에서 종목명·법인명으로 상장 여부를 확인한다 (최근 10일 중 가장 최근 기준일) */
export async function findListedStock(
  name: string,
): Promise<LookupResult<ListedStock>> {
  const begin = kstDate(DAYS);
  const end = kstDate(0);
  const q = name.trim();
  try {
    const common = { beginBasDt: begin, numOfRows: "500", pageNo: "1" };
    // 종목명(예: NAVER)과 법인명(예: 네이버(주))이 다를 수 있어 둘 다 찾는다.
    // 영문 약어·한글 발음으로 바꿔 적은 이름(예: NH ↔ 엔에이치)도 함께 찾는다.
    const responses = await Promise.all(
      nameVariants(q).flatMap((v) => [
        callDataGoKr(URL, { ...common, likeItmsNm: v }),
        callDataGoKr(URL, { ...common, likeCorpNm: v }),
      ]),
    );

    // 종목별로 가장 최근 기준일 하나만 남긴다
    const latest = new Map<string, ListedStock>();
    for (const it of responses.flatMap((r) => r.items)) {
      const stock: ListedStock = {
        name: it.itmsNm ?? "",
        corpName: it.corpNm ?? "",
        market: it.mrktCtg ?? "",
        code: (it.srtnCd ?? "").replace(/^A/, ""),
        basDt: it.basDt ?? "",
      };
      const key = it.isinCd || stock.code || stock.name;
      const prev = latest.get(key);
      if (!prev || stock.basDt > prev.basDt) latest.set(key, stock);
    }

    const items = pickSimilar(q, [...latest.values()], (s) => [
      s.name,
      s.corpName,
    ]);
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
