// 소리로 읽어 주기 (브라우저 내장 음성, Web Speech API). 글은 서버로 보내지 않는다.
// 기기 안에서 소리를 만드는 한국어 음성(localService)만 쓴다.
// 데스크톱 크롬의 'Google 한국의' 같은 음성은 글을 구글 서버로 보내 소리를 만들기 때문이다.
import type { AnalysisResult } from "./analysis";
import { STAGE_GUIDE } from "./stages";

export const SPEECH_RATE = 0.9;

/** 기기 안 한국어 음성. 없으면 null */
export function pickKoreanVoice(
  voices: SpeechSynthesisVoice[],
): SpeechSynthesisVoice | null {
  const ko = voices.filter(
    (v) =>
      v.lang.toLowerCase().replace("_", "-").startsWith("ko") && v.localService,
  );
  return ko.find((v) => v.default) ?? ko[0] ?? null;
}

/** 화면 글을 귀로 듣기 좋게 바꾼다 (전화번호는 한 자리씩, 기호는 말로) */
export function toSpoken(text: string): string {
  return (
    text
      .replace(/1332/g, "일 삼 삼 이")
      .replace(/(^|\D)112(?!\d)/g, "$1일 일 이")
      .replace(/1:1/g, "일대일")
      // 010-****-**** 처럼 가린 번호는 통째로 한 번만 읽는다
      .replace(/[\d-]*\*{3,}[\d*-]*/g, " 가려진 번호 ")
      .replace(/[·ㆍ]/g, ", ")
      .replace(/[“”"‘’'「」]/g, "")
      .replace(/\s+/g, " ")
      .trim()
  );
}

/** 한 번에 너무 긴 글은 일부 기기(아이폰 등)에서 끊기므로 문장 단위로 나눈다 */
export function splitForSpeech(text: string, max = 160): string[] {
  const sentences = text.match(/[^.!?。\n]+[.!?。]?/g) ?? [];
  const out: string[] = [];
  let buf = "";
  for (const s of sentences.map((x) => x.trim()).filter(Boolean)) {
    if (buf && (buf + " " + s).length > max) {
      out.push(buf);
      buf = s;
    } else buf = buf ? `${buf} ${s}` : s;
  }
  if (buf) out.push(buf);
  return out;
}

const ORDINAL = [
  "첫 번째",
  "두 번째",
  "세 번째",
  "네 번째",
  "다섯 번째",
  "여섯 번째",
  "일곱 번째",
  "여덟 번째",
];

/** 결과 화면을 읽어 줄 글 (화면에 보이는 고정 글과 결과만 쓴다) */
export function resultSpeech(result: AnalysisResult): string[] {
  const { signals } = result;
  const parts: string[] = [];
  if (signals.length === 0) {
    parts.push(
      "위험 신호를 찾지 못했어요. 그래도 안전하다는 뜻은 아니에요. 송금 전에 한 번 더 확인하세요.",
    );
  } else {
    parts.push(
      `위험 신호 ${signals.length}개를 찾았어요. 송금 전에 꼭 확인하세요.`,
    );
    if (result.stage) {
      const g = STAGE_GUIDE[result.stage.stage];
      parts.push(
        `흔한 사기 흐름 중 지금 ${result.stage.stage} 단계로 보여요. 다음엔 보통, ${g.next} ${g.todo}`,
      );
    }
    signals.forEach((s, i) => {
      parts.push(
        `${ORDINAL[i] ?? `${i + 1}번째`}, ${s.type}. 메시지에 이런 말이 있었어요. ${s.quote}. ${s.explain}`,
      );
    });
  }
  parts.push(
    "지금 할 수 있는 일이에요. 금감원 1332에 상담하세요. 이미 돈을 보냈다면 경찰 112에 먼저 신고하세요. 송금 전에 가족과 한 번 더 상의해 보세요.",
  );
  return parts.map(toSpoken);
}
