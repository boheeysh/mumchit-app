// 에이전트가 부를 수 있는 사실 확인 도구 5개 (서버 전용).
// 공공데이터 함수 4개 + 금융정보분석원 가상자산사업자 신고 목록을 그대로 연결한다.
import "server-only";
import type { FunctionTool } from "openai/resources/responses/responses";
import type { ToolName } from "./analysis";
import {
  findAdvisoryFirm,
  findCryptoExchange,
  findFinancialCompany,
  findListedStock,
  getRecentPrice,
  type LookupResult,
} from "./publicData";

const nameParam = (what: string) => ({
  type: "object",
  additionalProperties: false,
  required: ["name"],
  properties: {
    name: {
      type: "string",
      description: `${what}. <message> 원문에 나온 고유 이름을 글자 그대로 쓴다. (주)·주식회사는 빼도 된다. '연구소', '저희 회사', '증권사', '거래소', '전용 앱'처럼 고유 이름이 없는 일반 단어는 넣지 않는다 (그럴 땐 도구를 부르지 않는다).`,
    },
  },
});

export const TOOL_DEFINITIONS: FunctionTool[] = [
  {
    type: "function",
    name: "check_listed_stock",
    strict: true,
    description:
      "상대가 '상장됐다', '상장 임박', '곧 상장' 이라고 말한 종목이 한국거래소(KOSPI·KOSDAQ·KONEX)에 실제 상장돼 있는지 공공데이터 목록에서 확인한다. " +
      "쓸 때: 원문에 구체적인 종목명이나 회사명이 있고, 그 종목의 상장 여부가 주장에 들어 있을 때. " +
      "쓰지 말 때: '상장 임박 종목', '이 종목'처럼 이름이 없을 때, 회사 소개만 하고 주식 얘기가 없을 때.",
    parameters: nameParam("확인할 종목명 또는 회사명"),
  },
  {
    type: "function",
    name: "check_financial_company",
    strict: true,
    description:
      "상대가 내세운 회사(증권사·자산운용사·투자회사 등)가 금융위원회 금융회사 목록에 있는지 확인한다. " +
      "쓸 때: 원문에 '○○투자', '○○증권', '○○파트너스'처럼 회사 이름이 있고, 상대가 그 회사 소속이라거나 정식 회사라고 내세울 때. " +
      "쓰지 말 때: 회사 이름이 없을 때, 개인 이름·채팅방 이름·앱 이름일 때.",
    parameters: nameParam("확인할 회사 이름"),
  },
  {
    type: "function",
    name: "check_advisory_firm",
    strict: true,
    description:
      "상대가 투자자문·1:1 종목 상담·리딩을 한다고 할 때, 그 업체가 정식 투자자문·투자일임사 목록에 있는지 확인한다. " +
      "쓸 때: 원문에 업체 이름이 있고, 종목 상담·추천·리딩·'정식 투자자문사' 같은 말이 있을 때. " +
      "쓰지 말 때: 업체 이름이 없을 때, 종목 상담 얘기가 전혀 없을 때.",
    parameters: nameParam("확인할 업체 이름"),
  },
  {
    type: "function",
    name: "get_recent_price",
    strict: true,
    description:
      "상대가 특정 종목의 수익률·급등·주가를 말했을 때, 그 종목의 실제 최근 종가와 등락률을 공공데이터에서 확인한다. " +
      "미래 주가를 예측하거나 확인하는 도구가 아니다. 실제 최근 기록만 보여준다. " +
      "쓸 때: 원문에 구체적인 종목명과 함께 급등·수익률·주가 이야기가 있을 때. " +
      "쓰지 말 때: 종목명이 없을 때('이 종목', '상장 임박 종목'), 수익률 얘기가 없을 때.",
    parameters: nameParam("확인할 종목명"),
  },
  {
    type: "function",
    name: "check_crypto_exchange",
    strict: true,
    description:
      "상대가 가입·설치하라거나 코인을 사고팔라고 내세운 가상자산 거래소·코인 지갑·코인 사이트가 금융정보분석원에 신고된 가상자산사업자 목록에 있는지 확인한다. " +
      "쓸 때: 원문에 거래소·코인 사이트·지갑 이름이 있고, 그곳에 가입·입금·코인 구매·보상금 수령을 하라고 할 때. " +
      "쓰지 말 때: 이름이 없을 때('전용 거래소', '이 사이트'), 코인 이름만 있을 때(◈◈코인 같은 코인 종류는 사업자가 아니다), 주식 종목일 때, 메시지에 코인·가상자산 이야기가 없을 때(주식 앱·'회원 전용 거래소'·HTS/MTS는 가상자산 거래소가 아니다).",
    parameters: nameParam("확인할 거래소·코인 사이트 이름"),
  },
];

const RUNNERS: Record<
  ToolName,
  (name: string) => Promise<LookupResult<unknown>>
> = {
  check_listed_stock: findListedStock,
  check_financial_company: findFinancialCompany,
  check_advisory_firm: findAdvisoryFirm,
  get_recent_price: getRecentPrice,
  check_crypto_exchange: findCryptoExchange,
};

/** 도구를 실행한다. timeoutMs 안에 끝나지 않으면 '확인 실패'로 돌려준다 (앱은 멈추지 않는다) */
export async function runTool(
  tool: ToolName,
  name: string,
  timeoutMs: number,
  source = "",
): Promise<LookupResult<unknown>> {
  const failed: LookupResult<unknown> = {
    status: "error",
    items: [],
    source,
    basDt: "",
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      RUNNERS[tool](name),
      new Promise<LookupResult<unknown>>((resolve) => {
        timer = setTimeout(() => resolve(failed), Math.max(0, timeoutMs));
      }),
    ]);
  } catch {
    return failed;
  } finally {
    clearTimeout(timer);
  }
}

export const TOOL_SOURCES: Record<ToolName, string> = {
  check_listed_stock: "금융위원회_KRX상장종목정보",
  check_financial_company: "금융위원회_금융회사기본정보",
  check_advisory_firm: "금융위원회_금융회사기본정보(투자자문·투자일임사)",
  get_recent_price: "금융위원회_주식시세정보",
  check_crypto_exchange: "금융정보분석원_가상자산사업자 신고 현황",
};
