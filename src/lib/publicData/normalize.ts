// 이름 비교: 공백, (주), 주식회사, ㈜ 를 지우고 비교한다.
// 공공데이터는 같은 회사를 'NH투자증권'이 아니라 '엔에이치투자증권(주)'처럼 한글 발음으로 적기도 하고,
// 'DB증권(주)'처럼 영문 그대로 적기도 한다. 그래서 영문 약어 ↔ 한글 발음 표기를 서로 바꾼 이름도 함께 찾는다.

export function normalizeName(name: string): string {
  return name
    .replace(/\(\s*주\s*\)|㈜|주식회사/g, "")
    .replace(/\s+/g, "")
    .toLowerCase();
}

// ── 영문 약어 ↔ 한글 발음 ───────────────────────────────────
const LETTER_KO: Record<string, string> = {
  A: "에이",
  B: "비",
  C: "씨",
  D: "디",
  E: "이",
  F: "에프",
  G: "지",
  H: "에이치",
  I: "아이",
  J: "제이",
  K: "케이",
  L: "엘",
  M: "엠",
  N: "엔",
  O: "오",
  P: "피",
  Q: "큐",
  R: "알",
  S: "에스",
  T: "티",
  U: "유",
  V: "브이",
  W: "더블유",
  X: "엑스",
  Y: "와이",
  Z: "지",
};

// 긴 발음부터 맞춰 본다 (에이치를 에이+치로 자르지 않도록). '지'는 G로 본다.
const KO_LETTER = Object.entries(LETTER_KO)
  .filter(([letter]) => letter !== "Z")
  .map(([letter, ko]) => [ko, letter] as const)
  .sort((a, b) => b[0].length - a[0].length);

/** 'NH투자증권' → '엔에이치투자증권'. 대문자 2~4자 약어만 바꾼다 (NAVER 같은 긴 영문 이름은 그대로) */
export function latinToKorean(name: string): string {
  return name.replace(/(?<![A-Za-z])[A-Z]{2,4}(?![A-Za-z])/g, (m) =>
    [...m].map((c) => LETTER_KO[c]).join(""),
  );
}

/** '케이비증권' → 'KB증권'. 이름 맨 앞이 알파벳 발음 2글자 이상으로 시작할 때만 바꾼다 */
export function koreanToLatin(name: string): string {
  const s = name.replace(/^\s*(\(\s*주\s*\)|㈜|주식회사)\s*/, "");
  let i = 0;
  let letters = "";
  while (i < s.length) {
    const hit = KO_LETTER.find(([ko]) => s.startsWith(ko, i));
    if (!hit) break;
    letters += hit[1];
    i += hit[0].length;
  }
  if (letters.length < 2 || i >= s.length) return name;
  return letters + s.slice(i);
}

/** 원래 이름 + 바꿔 적은 이름 (중복 없이, 원래 이름이 맨 앞) */
export function nameVariants(name: string): string[] {
  const out: string[] = [];
  for (const v of [name, latinToKorean(name), koreanToLatin(name)]) {
    const t = v.trim();
    if (t && !out.some((o) => normalizeName(o) === normalizeName(t)))
      out.push(t);
  }
  return out;
}

/** 표기만 다른 같은 이름인지 (예: NH투자증권 = 엔에이치투자증권(주)) */
export function sameName(a: string, b: string): boolean {
  const bs = nameVariants(b).map(normalizeName);
  return nameVariants(a).some((v) => bs.includes(normalizeName(v)));
}

/**
 * query와 비슷한 이름을 골라 최대 limit개 돌려준다.
 * 순서: 정확히 같음 → 앞부분이 같음 → 이름 안에 포함됨. 같은 순위면 짧은 이름 먼저.
 * query의 바꿔 적은 이름(nameVariants)도 함께 비교한다.
 * names는 비교할 이름 후보들(예: 종목명과 법인명)
 */
export function pickSimilar<T>(
  query: string,
  items: T[],
  names: (item: T) => string[],
  limit = 3,
): T[] {
  const qs = nameVariants(query).map(normalizeName).filter(Boolean);
  if (qs.length === 0) return [];
  const scored: { item: T; rank: number; len: number }[] = [];
  for (const item of items) {
    let best = Infinity;
    let len = Infinity;
    for (const raw of names(item)) {
      const n = normalizeName(raw);
      if (!n) continue;
      for (const q of qs) {
        const rank =
          n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : Infinity;
        if (rank < best || (rank === best && n.length < len)) {
          best = rank;
          len = n.length;
        }
      }
    }
    if (best < Infinity) scored.push({ item, rank: best, len });
  }
  return scored
    .sort((a, b) => a.rank - b.rank || a.len - b.len)
    .slice(0, limit)
    .map((s) => s.item);
}
