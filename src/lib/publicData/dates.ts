// 한국 시간 기준 날짜(YYYYMMDD)
const KST_OFFSET = 9 * 60 * 60 * 1000;

export function kstDate(daysAgo = 0, now = Date.now()): string {
  const d = new Date(now + KST_OFFSET - daysAgo * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

/** 오늘(한국 시간)부터 거슬러 올라간 평일 n개의 '며칠 전' 값 (토·일 제외, 공휴일은 모름) */
export function recentWeekdays(n: number, now = Date.now()): number[] {
  const out: number[] = [];
  for (let d = 0; out.length < n && d < n * 2 + 7; d++) {
    const day = new Date(
      now + KST_OFFSET - d * 24 * 60 * 60 * 1000,
    ).getUTCDay();
    if (day !== 0 && day !== 6) out.push(d);
  }
  return out;
}
