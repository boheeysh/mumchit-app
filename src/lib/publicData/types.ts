// 공공데이터 사실 확인 도구가 돌려주는 공통 모양
export type LookupStatus = "found" | "not_found" | "error";

export type LookupResult<T> = {
  status: LookupStatus;
  /** 비슷한 이름 순서로 최대 3개 */
  items: T[];
  /** 데이터 출처(API 이름) */
  source: string;
  /** 데이터 기준일(YYYYMMDD). 기간을 조회했는데 결과가 없으면 "YYYYMMDD~YYYYMMDD" */
  basDt: string;
};

export type ListedStock = {
  name: string; // 종목명 itmsNm
  corpName: string; // 법인명 corpNm
  market: string; // KOSPI, KOSDAQ, KONEX
  code: string; // 단축코드 srtnCd
  basDt: string;
};

export type FinancialCompany = {
  name: string; // 금융회사명 fncoNm
  representative: string; // 대표자 fncoRprNm
  market: string; // 상장 구분 corpRegMrktDcdNm
  homepage: string;
  phone: string;
  basDt: string;
};

export type StockPrice = {
  name: string;
  code: string;
  market: string;
  close: number; // 종가 clpr
  change: number; // 전일 대비 vs
  changeRate: number; // 등락률 fltRt (%)
  basDt: string;
};

export type CryptoExchange = {
  name: string; // 신고수리된 사업자 이름 (FIU 공지 표기)
  aliases: string[];
  /** exact: 표기만 다른 같은 이름 / partial: 이름 일부만 겹침 (다른 곳일 수 있음) */
  match: "exact" | "partial";
  basDt: string;
};
