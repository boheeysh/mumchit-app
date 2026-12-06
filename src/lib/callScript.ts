// 금감원 1332에 전화할 때 읽을 대본. AI 없이 고정 틀에 분석 결과를 채운다 (브라우저 전용, 서버로 보내지 않는다).
// - 업체·종목 이름은 AI가 뽑은 값이라, 받은 메시지 원문에 실제로 있는 이름만 넣는다 (절대 원칙 3)
// - '안전', '사기 확정' 같은 판정은 넣지 않고 "확인하고 싶어요"라고만 말한다 (절대 원칙 1)
import type { AnalysisResult, RequestedAction } from "./analysis";

export const CHANNELS = [
  "문자",
  "카카오톡",
  "오픈채팅·텔레그램",
  "전화",
  "기타",
] as const;
export type Channel = (typeof CHANNELS)[number];

export type CallChoices = {
  channel: Channel | null;
  /** 돈을 이미 보냈는지 (null: 아직 안 고름 → 안 보낸 것으로 쓴다) */
  sent: boolean | null;
  /** 상대 연락처나 계좌번호를 갖고 있는지 */
  hasContact: boolean | null;
};

const CHANNEL_TEXT: Record<Channel, string> = {
  문자: "문자로",
  카카오톡: "카카오톡으로",
  "오픈채팅·텔레그램": "오픈채팅이나 텔레그램으로",
  전화: "전화로",
  기타: "",
};

const ACTION_TEXT: Record<RequestedAction, string> = {
  입금: "돈을 입금하라고",
  "앱 설치": "앱을 설치하라고",
  "링크 클릭": "링크를 누르라고",
  개인정보: "개인정보를 알려 달라고",
};

/** 대본에 넣을 인용 최대 개수·길이 (전화로 읽기 좋게) */
const MAX_QUOTES = 3;
const MAX_QUOTE_CHARS = 60;

const squash = (s: string) => s.replace(/\s+/g, "").toLowerCase();

/** 원문에 실제로 있는 이름만 (띄어쓰기 차이는 무시) */
function namesInOriginal(names: string[], original: string): string[] {
  const o = squash(original);
  const out: string[] = [];
  for (const n of names.map((x) => x.trim()).filter(Boolean)) {
    if (o.includes(squash(n)) && !out.some((x) => squash(x) === squash(n)))
      out.push(n);
  }
  return out;
}

/** 받침이 있으면 '이라는', 없으면 '라는'. 마지막 한글(또는 숫자)을 보고 고른다 */
const DIGIT_HAS_FINAL = "013678"; // 영·일·삼·육·칠·팔
export function irangeun(text: string): string {
  const chars = [...text.replace(/[\s.,!?…“”‘’"'()\[\]]+$/g, "")];
  const last = chars.at(-1) ?? "";
  const code = last.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3)
    return (code - 0xac00) % 28 === 0 ? "라는" : "이라는";
  if (/\d/.test(last))
    return DIGIT_HAS_FINAL.includes(last) ? "이라는" : "라는";
  if (last === "%") return "라는"; // 퍼센트
  return "이라는";
}

const quoted = (names: string[]) => names.map((n) => `‘${n}’`).join(", ");

function joinActions(actions: string[]): string {
  if (actions.length <= 1) return actions[0] ?? "";
  // '돈을 입금하라고, 앱을 설치하라고' → 마지막만 '~하라고 했어요'로 끝나도록 쉼표로 잇는다
  return actions.join(", ");
}

const shorten = (q: string) =>
  q.length > MAX_QUOTE_CHARS ? `${q.slice(0, MAX_QUOTE_CHARS)}…` : q;

export function buildCallScript(
  result: AnalysisResult,
  original: string,
  choices: CallChoices,
): string[] {
  const lines: string[] = [];
  const hasRisk = result.signals.length > 0;
  const sent = choices.sent === true;

  lines.push(
    hasRisk
      ? "안녕하세요. 투자 권유를 받았는데 사기인지 확인하고 싶어서 전화했어요."
      : "안녕하세요. 투자 권유를 받았는데 위험 신호는 찾지 못했지만 확인하고 싶어서 전화했어요.",
  );

  const via = choices.channel ? CHANNEL_TEXT[choices.channel] : "";
  if (via) lines.push(`${via} 연락을 받았어요.`);

  const companies = namesInOriginal(
    result.claims.filter((c) => c.kind === "company").map((c) => c.name),
    original,
  );
  const stocks = namesInOriginal(
    result.claims.filter((c) => c.kind === "stock").map((c) => c.name),
    original,
  );
  if (companies.length > 0)
    lines.push(
      `상대는 ${quoted(companies)}${irangeun(companies.at(-1)!)} 업체 이름을 말했어요.`,
    );
  if (stocks.length > 0)
    lines.push(`상대가 ${quoted(stocks)} 종목 이야기를 했어요.`);

  const quotes = result.signals
    .slice(0, MAX_QUOTES)
    .map((s) => `“${shorten(s.quote)}”`);
  if (quotes.length > 0)
    lines.push(
      `메시지에 ${quotes.join(", ")}${irangeun(quotes.at(-1)!)} 말이 있었어요.`,
    );

  const actions = result.requested_actions
    .map((a) => ACTION_TEXT[a])
    .filter(Boolean);
  if (actions.length > 0) lines.push(`상대가 ${joinActions(actions)} 했어요.`);

  if (sent) {
    lines.push("이미 돈을 보냈어요. 지급정지를 하려면 어떻게 해야 하나요?");
  } else if (choices.sent === false) {
    lines.push("아직 돈은 보내지 않았어요.");
  }
  if (choices.hasContact === true)
    lines.push("상대 연락처나 계좌번호는 갖고 있어요.");

  lines.push(
    companies.length > 0
      ? "이 업체가 정식 금융회사인지, 어떻게 하면 좋을지 알려 주세요."
      : "이 권유를 어떻게 하면 좋을지 알려 주세요.",
  );
  return lines;
}

/** 전화 전에 준비할 것 (고정 목록) */
export function prepareList(choices: CallChoices): string[] {
  const list = ["받은 메시지 화면 (캡처나 대화방)"];
  if (choices.hasContact !== false) list.push("상대 연락처·계좌번호 (있다면)");
  if (choices.sent === true)
    list.push("송금 내역 (보낸 날짜, 금액, 받은 계좌)");
  return list;
}

/** 이미 돈을 보냈을 때 대본 위에 먼저 보여 주는 고정 안내 */
export const SENT_FIRST_NOTICE =
  "돈을 이미 보냈다면 1332보다 먼저 경찰 112에 신고하고, 돈을 보낸 은행 고객센터에 전화해 지급정지가 되는지 물어보세요. 빠를수록 좋아요.";
