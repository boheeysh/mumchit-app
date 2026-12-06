// 분석 결과의 형식. 서버(API Route)와 화면이 함께 쓴다. 키나 비밀 값은 두지 않는다.
import type { VerdictLabel } from "./verdict";

export const SIGNAL_TYPES = [
  "원금·수익 보장",
  "비현실적 수익률",
  "1:1 종목 상담·오픈채팅 운영",
  "전용 앱·외부 사이트 설치 유도",
  "비상장·상장 임박 권유",
  "유명인·기관 사칭",
  "시간 압박·선착순",
  "손실 복구·환불 대행 제안",
] as const;
export type SignalType = (typeof SIGNAL_TYPES)[number];

export const CLAIM_KINDS = ["stock", "company", "return"] as const;
export type ClaimKind = (typeof CLAIM_KINDS)[number];

export const REQUESTED_ACTIONS = [
  "입금",
  "앱 설치",
  "링크 클릭",
  "개인정보",
] as const;
export type RequestedAction = (typeof REQUESTED_ACTIONS)[number];

export type Signal = { type: SignalType; quote: string; explain: string };

// ── 사기 진행 단계 (금감원 경보의 리딩방 사기 흐름) ─────────────
export const SCAM_STAGES = [
  "접근",
  "신뢰 쌓기",
  "돈 요구",
  "가짜 앱·사이트",
  "출금 막힘",
  "2차 접근",
] as const;
export type ScamStage = (typeof SCAM_STAGES)[number];
/** AI 출력: 단계를 모르면 "없음" */
export const STAGE_NONE = "없음";
/** 검문을 통과한 단계: 근거 인용이 원문에 있을 때만 */
export type StageInfo = { stage: ScamStage; quote: string };
export type Claim = { kind: ClaimKind; name: string; detail: string };

/** AI가 돌려주는 원본 형식 (검문 전) */
export type RawAnalysis = {
  signals: Signal[];
  claims: Claim[];
  requested_actions: RequestedAction[];
};

/** AI가 돌려주는 단계 원본 (검문 전) */
export type RawStage = { stage: ScamStage | typeof STAGE_NONE; quote: string };

// ── 사실 확인 도구 (에이전트) ─────────────────────────────
export const TOOL_NAMES = [
  "check_listed_stock",
  "check_financial_company",
  "check_advisory_firm",
  "get_recent_price",
  "check_crypto_exchange",
] as const;
export type ToolName = (typeof TOOL_NAMES)[number];

/** AI가 최종 출력에 쓰는 사실 확인 항목 (상태·출처·기준일은 쓰지 않는다) */
export type RawFact = {
  claim: string;
  tool: ToolName;
  name: string;
  explain: string;
};

export type FactStatus = "found" | "not_found" | "error";

/** 화면에 보여줄 사실 확인 항목. 상태·결과·출처·기준일·링크는 서버가 도구 실행 기록에서 만든다 */
export type Fact = {
  claim: string; // 상대의 주장 (AI 요약)
  tool: ToolName;
  name: string; // 조회한 이름
  status: FactStatus; // 도구 실행 결과 그대로
  statusLabel: string; // 확인됨 / 목록에서 확인되지 않았어요 / 확인하지 못했어요
  result: string; // 서버가 도구 결과로 만든 문장 (숫자 포함)
  explain: string; // 쉬운 설명 (목록 없음·실패일 때는 서버 고정 문장)
  source: string; // 예: 금융위원회 KRX상장종목정보
  basDt: string; // 예: 2026.12.03 (없으면 빈 문자열)
  links: { label: string; href: string }[]; // 파인 검색 링크
};

/** API가 화면에 돌려주는 형식 (검문 후, 등급은 코드가 정함) */
export type AnalysisResult = RawAnalysis & {
  verdict: VerdictLabel;
  facts: Fact[];
  /** 위험 신호가 있고 근거가 원문에 있을 때만. 없으면 null */
  stage: StageInfo | null;
};

/** 기다리는 화면에 보여줄 진행 단계 */
export type AnalyzeStep = "reading" | ToolName | "finalizing";

/** /api/analyze 스트림(NDJSON)의 한 줄 */
export type AnalyzeStreamEvent =
  | { type: "progress"; step: AnalyzeStep }
  | { type: "result"; data: AnalysisResult }
  | { type: "error"; code: AnalyzeErrorCode };

export const MAX_TEXT_LENGTH = 5000;

/** API 오류 코드: 화면에서 쉬운 말로 바꿔 보여준다 */
export type AnalyzeErrorCode =
  | "EMPTY"
  | "TOO_LONG"
  | "BAD_REQUEST"
  | "NOT_CONFIGURED"
  | "BUSY"
  | "RATE_LIMITED"
  | "AI_FAILED";

// 사진 받아쓰기 (/api/read-image)
export const MAX_IMAGES = 5;
/** 브라우저에서 줄일 때 긴 변의 최대 길이 */
export const IMAGE_MAX_SIDE = 1600;
/** 서버가 받는 한 장의 최대 크기. 브라우저에서 줄인 JPEG는 보통 이보다 훨씬 작다 */
export const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;
/** 요청 전체 최대 크기 (Vercel 함수 요청 한도 4.5MB 안쪽) */
export const MAX_TOTAL_IMAGE_BYTES = 4 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type ReadImageResult = { transcript: string };

export type ReadImageErrorCode =
  | "NO_IMAGES"
  | "TOO_MANY"
  | "TOO_LARGE"
  | "BAD_TYPE"
  | "UNREADABLE"
  | "BAD_REQUEST"
  | "NOT_CONFIGURED"
  | "BUSY"
  | "RATE_LIMITED"
  | "AI_FAILED";
