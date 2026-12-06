// '가족에게 보내기': 보낼 글과 전화·문자·카카오톡 주소를 만든다 (브라우저 전용, 서버로 보내지 않는다).
// 가족 전화번호는 입력칸에만 있고 어디에도 저장하지 않는다.
import type { Signal } from "./analysis";
import { GUIDE_ITEMS } from "./guide";
import { VERDICTS } from "./verdict";

/** 안내 페이지 주소. 위험 신호가 있으면 첫 번째 신호의 수법 위치(#slug)로 바로 가게 한다 */
export function guideLink(origin: string, signals: Signal[]): string {
  const slug = GUIDE_ITEMS.find((g) => g.type === signals[0]?.type)?.slug;
  return `${origin}/guide${slug ? `#${slug}` : ""}`;
}

/** 가족에게 보낼 글. 인용은 이미 가려진(마스킹된) 원문 문장이다 */
export function buildShareText(signals: Signal[], guideUrl?: string): string {
  const lines =
    signals.length === 0
      ? [
          `[멈칫] ${VERDICTS.NO_RISK_FOUND}`,
          "투자 권유 메시지를 받았는데 위험 신호는 찾지 못했어요. 그래도 송금 전에 같이 한 번 봐 주세요.",
        ]
      : [
          `[멈칫] ${VERDICTS.RISK_FOUND} ${signals.length}개`,
          "투자 권유 메시지를 받았는데 이런 말이 사기 수법과 닮았대요.",
          ...signals.map((s, i) => `${i + 1}. ${s.type}: “${s.quote}”`),
          "송금 전에 같이 확인해 주세요.",
        ];
  lines.push("금감원 상담 1332");
  if (guideUrl) lines.push(`사기 수법 안내: ${guideUrl}`);
  return lines.join("\n");
}

/** 숫자만 남긴다. 휴대폰·지역번호(9~11자리, 0으로 시작)가 아니면 null */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  return /^0\d{8,10}$/.test(digits) ? digits : null;
}

export const telHref = (phone: string) => `tel:${phone}`;

/** 문자 앱 주소. 아이폰은 'sms:번호&body=', 안드로이드는 'sms:번호?body=' 형식을 쓴다 */
export function smsHref(phone: string | null, body: string, ios: boolean) {
  return `sms:${phone ?? ""}${ios ? "&" : "?"}body=${encodeURIComponent(body)}`;
}

/** 카카오톡 앱을 여는 주소 (글을 넣어 주지는 못한다 → 먼저 복사해 둔다) */
export const KAKAOTALK_URL = "kakaotalk://launch";

export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/** 클립보드 복사. 권한이 없으면 예전 방식(execCommand)으로 한 번 더 시도한다 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}
