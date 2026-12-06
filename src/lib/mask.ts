// 주민등록번호·전화번호·계좌번호·카드번호를 '***'로 가린다.
// 브라우저(③ 화면에 보여주기 전, /api/analyze 로 보내기 직전)와 서버(/api/analyze 받자마자) 양쪽에서 쓴다.

export const MASK = "***";

// 숫자 사이 구분자: 하이픈·점·닫는 괄호·공백(줄바꿈은 제외)
const SEP = String.raw`[ \t]*[-.)]?[ \t]*`;

/** 주민등록번호: 생년월일 6자리 + 7자리 (하이픈·공백 있어도 됨) */
const RESIDENT = new RegExp(
  String.raw`(?<!\d)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])${SEP}[1-8]\d{6}(?!\d)`,
  "g",
);

/** 휴대전화 010·011… 과 지역번호(02, 031…), 070 인터넷전화. (010)1234-5678 처럼 괄호도 */
const PHONE = new RegExp(
  String.raw`(?<!\d)\(?(?:01[016789]|02|0[3-6][1-5]|070)${SEP}\d{3,4}${SEP}\d{4}(?!\d)`,
  "g",
);

/**
 * 계좌번호·카드번호 후보: 숫자 덩어리가 하이픈이나 공백 한 칸으로 이어진 것.
 * 숫자 개수가 10~16자리일 때만 가린다 (계좌 10~14자리, 카드 15~16자리.
 * 날짜·금액은 자릿수가 모자라거나 쉼표가 있어 걸리지 않는다)
 */
const ACCOUNT_CANDIDATE = /(?<![\d-])\d+(?:(?:-|[ \t])\d+)*(?![\d-])/g;

const digitCount = (s: string) => s.replace(/\D/g, "").length;

/** 전각 숫자(０-９)를 보통 숫자로 */
const toHalfWidthDigits = (s: string) =>
  s.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

export function maskSensitive(text: string): string {
  return toHalfWidthDigits(text)
    .replace(RESIDENT, MASK)
    .replace(PHONE, MASK)
    .replace(ACCOUNT_CANDIDATE, (m) => {
      const n = digitCount(m);
      return n >= 10 && n <= 16 && !m.includes("--") ? MASK : m;
    });
}
