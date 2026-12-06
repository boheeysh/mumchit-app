// 파인(금융감독원 금융소비자 정보포털) 검색 페이지로 바로 가는 주소.
// 두 페이지 모두 GET 검색이라 이름을 붙이면 검색 결과가 바로 열린다 (2026-12-04 확인).

export const FINE_HOME = "https://fine.fss.or.kr";

/** 파인 버튼 아래에 붙이는 안내. 금감원 사이트가 점검 중이거나 접속이 막혀 안 열릴 때 다음에 할 일 */
export const FINE_FALLBACK =
  "파인이 열리지 않으면 금감원 1332에 업체 이름을 말하고 물어보세요.";

/** 파인 검색은 포함 검색이라 (주)·주식회사 같은 꼬리표를 빼야 더 잘 찾는다 */
const searchTerm = (name?: string | null) =>
  (name ?? "")
    .replace(/\(\s*주\s*\)|㈜|주식회사/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** 제도권 금융회사 조회 */
export function fineFinancialCompanyUrl(name?: string | null): string {
  const qs = new URLSearchParams({ menuNo: "900038" });
  const q = searchTerm(name);
  if (q) qs.set("searchStr", q);
  return `${FINE_HOME}/fine/fncco/systemFncCo/list.do?${qs}`;
}

/** 유사투자자문업자 조회 (업체명 검색) */
export function fineSimilarAdvisoryUrl(name?: string | null): string {
  const qs = new URLSearchParams({ menuNo: "900520" });
  const q = searchTerm(name);
  if (q) {
    qs.set("searchCnd", "1");
    qs.set("searchStr", q);
  }
  return `${FINE_HOME}/fine/fncco/invsmCnsut/list.do?${qs}`;
}
