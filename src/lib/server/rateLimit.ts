// IP마다 1시간에 정해진 횟수까지만 받는다.
// - analysis: /api/analyze, /api/read-image 합산 20번
// - chat: /api/chat 질문 40번 (분석과 따로 센다)
// 서버 메모리에 '언제 요청했는지'만 잠깐 둔다. 입력 내용은 두지 않는다.
// 한계: Vercel에서는 서버 인스턴스마다 따로 세기 때문에 대략적인 제한이다.
// 정확하게 하려면 Upstash Redis 같은 외부 저장소로 바꿔야 한다.
import "server-only";

export const RATE_LIMITS = { analysis: 20, chat: 40 } as const;
export type RateBucket = keyof typeof RATE_LIMITS;
export const RATE_WINDOW_MS = 60 * 60 * 1000;

const hits = new Map<string, number[]>();

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/** 한도 안이면 null, 넘었으면 다시 시도할 수 있을 때까지 남은 초 */
export function checkRateLimit(
  request: Request,
  bucket: RateBucket = "analysis",
): number | null {
  const now = Date.now();
  const ip = `${bucket}:${clientIp(request)}`;
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);

  if (recent.length >= RATE_LIMITS[bucket]) {
    hits.set(ip, recent);
    return Math.ceil((recent[0] + RATE_WINDOW_MS - now) / 1000);
  }
  recent.push(now);
  hits.set(ip, recent);

  // 메모리가 계속 늘지 않도록 오래된 IP는 가끔 지운다
  if (hits.size > 5000) {
    for (const [key, times] of hits) {
      if (times.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(key);
    }
  }
  return null;
}

/** 429 응답 */
export function rateLimited(retryAfter: number): Response {
  return Response.json(
    { error: "RATE_LIMITED" },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}
