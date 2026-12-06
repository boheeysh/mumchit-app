// 가상자산사업자 신고 목록 조회 (서버 전용).
// 목록은 금융정보분석원 공지를 npm run update:vasp 로 받아 코드에 넣어 둔 것이다 (분석 때 FIU를 부르지 않는다).
import "server-only";
import { normalizeName, sameName } from "./normalize";
import type { CryptoExchange, LookupResult } from "./types";
import { VASP_BAS_DT, VASP_LIST } from "./vaspList";

export const VASP_SOURCE = "금융정보분석원_가상자산사업자 신고 현황";
/** 상대가 말한 이름이 등록 이름의 일부일 때 최소 글자 수 (‘비트’로 ‘보라비트’를 잡지 않도록) */
const MIN_PARTIAL_QUERY = 3;

/** FIU 공지에는 한글 이름만 있어서, 메시지에 자주 나오는 영문 표기를 직접 짝지어 둔다 (손으로 관리) */
const EXTRA_ALIASES: Record<string, string[]> = {
  업비트: ["UPBIT"],
  빗썸: ["BITHUMB"],
  코인원: ["COINONE"],
  고팍스: ["GOPAX"],
  코어닥스: ["COREDAX"],
  플라이빗: ["FLYBIT"],
  포블: ["포블게이트", "FOBLGATE"],
  크립토닷컴: ["CRYPTO.COM"],
};

const namesOf = (v: { name: string; aliases: string[] }) => [
  v.name,
  ...v.aliases,
  ...(EXTRA_ALIASES[v.name] ?? []),
];

/**
 * 이름이 같거나 표기만 다르면 found.
 * 'upbit글로벌'처럼 등록된 이름 일부만 겹치면 not_found로 두고 items에 겹친 이름을 담는다
 * (진짜 거래소 이름을 빌린 가짜 사이트일 수 있어서 '확인됨'으로 보여 주지 않는다).
 */
export async function findCryptoExchange(
  name: string,
): Promise<LookupResult<CryptoExchange>> {
  const q = normalizeName(name);
  const base = { source: VASP_SOURCE, basDt: VASP_BAS_DT };
  if (!q) return { ...base, status: "not_found", items: [] };

  const exact = VASP_LIST.filter((v) =>
    namesOf(v).some((n) => sameName(n, name)),
  );
  if (exact.length > 0) {
    return {
      ...base,
      status: "found",
      items: exact
        .slice(0, 3)
        .map((v) => ({ ...v, match: "exact", basDt: VASP_BAS_DT })),
    };
  }

  const partial = VASP_LIST.filter((v) =>
    namesOf(v).some((raw) => {
      const n = normalizeName(raw);
      // '업비트글로벌'·'빗썸프로'처럼 등록 이름이 들어 있거나, 등록 이름 일부를 3글자 이상 말했을 때
      return (
        (n.length >= 2 && q.includes(n)) ||
        (q.length >= MIN_PARTIAL_QUERY && n.includes(q))
      );
    }),
  );
  return {
    ...base,
    status: "not_found",
    items: partial
      .slice(0, 3)
      .map((v) => ({ ...v, match: "partial", basDt: VASP_BAS_DT })),
  };
}

/**
 * 받은 메시지에 코인·가상자산 이야기가 있는지 (가상자산 거래소 조회를 할지 정할 때 쓴다).
 * '거래소'만으로는 정하지 않는다: 주식 메시지의 '한국거래소', '회원 전용 거래소'와 구별이 안 되기 때문이다.
 * 코인 관련 말이 있거나, 신고된 가상자산사업자 이름(영문 표기 포함)이 나오면 true.
 */
const CRYPTO_WORDS = [
  "코인",
  "가상자산",
  "가상화폐",
  "암호화폐",
  "암호자산",
  "비트코인",
  "이더리움",
  "리플",
  "테더",
  "usdt",
  "btc",
  "bitcoin",
  "ethereum",
  "토큰",
  "에어드랍",
  "에어드롭",
  "채굴",
  "디파이",
  "nft",
  "메인넷",
  "스테이킹",
  "블록체인",
];

export function mentionsCrypto(text: string): boolean {
  const t = text.replace(/\s+/g, "").toLowerCase();
  if (CRYPTO_WORDS.some((w) => t.includes(w))) return true;
  return VASP_LIST.some((v) =>
    namesOf(v).some((n) => {
      const k = n.replace(/\s+/g, "").toLowerCase();
      return k.length >= 2 && t.includes(k);
    }),
  );
}
