/**
 * 결과 등급은 이 두 가지뿐이다 (CLAUDE.md 절대 원칙 1).
 * "안전", "투자 가능" 같은 등급을 새로 만들지 않는다.
 */
export const VERDICTS = {
  RISK_FOUND: "위험 신호 발견",
  NO_RISK_FOUND: "위험 신호 미발견 · 추가 확인 권장",
} as const;

export type VerdictKey = keyof typeof VERDICTS;
export type VerdictLabel = (typeof VERDICTS)[VerdictKey];

/** 공공데이터 목록에 없을 때 쓰는 표현 (절대 원칙 4) */
export const NOT_IN_LIST_LABEL = "목록에서 확인되지 않음";
