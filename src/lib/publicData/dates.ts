// 한국 시간 기준 날짜(YYYYMMDD)
const KST_OFFSET = 9 * 60 * 60 * 1000;

export function kstDate(daysAgo = 0, now = Date.now()): string {
  const d = new Date(now + KST_OFFSET - daysAgo * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}
