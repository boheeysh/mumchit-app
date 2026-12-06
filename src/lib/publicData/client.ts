// 공공데이터포털 호출. 서버 전용: 키를 브라우저로 보내지 않는다.
import "server-only";

export const TIMEOUT_MS = 8_000;

export class PublicDataError extends Error {
  constructor(
    public kind: "NO_KEY" | "TIMEOUT" | "HTTP" | "API" | "PARSE" | "NETWORK",
  ) {
    super(kind);
  }
}

type Item = Record<string, string>;

/**
 * 금융위원회 API를 불러 item 목록과 전체 건수를 돌려준다.
 * 실패하면 PublicDataError를 던진다. 호출 주소에는 키가 들어 있으므로 어디에도 남기지 않는다.
 */
export async function callDataGoKr(
  url: string,
  params: Record<string, string>,
): Promise<{ items: Item[]; totalCount: number }> {
  const key = process.env.DATA_GO_KR_KEY;
  if (!key) throw new PublicDataError("NO_KEY");

  // serviceKey는 URLSearchParams로 넣는다 (Decoding 키를 한 번만 인코딩)
  const qs = new URLSearchParams({
    serviceKey: key,
    resultType: "json",
    ...params,
  });

  let res: Response;
  try {
    res = await fetch(`${url}?${qs}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    throw new PublicDataError(
      name === "TimeoutError" || name === "AbortError" ? "TIMEOUT" : "NETWORK",
    );
  }

  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new PublicDataError(res.ok ? "PARSE" : "HTTP"); // XML 오류 응답 등
  }

  const root = json as {
    OpenAPI_ServiceResponse?: unknown;
    response?: {
      header?: { resultCode?: string };
      body?: {
        totalCount?: number | string;
        items?: { item?: Item | Item[] } | "";
      };
    };
  };
  if (root.OpenAPI_ServiceResponse) throw new PublicDataError("API"); // 키·서비스 오류
  if (!res.ok) throw new PublicDataError("HTTP");
  if (root.response?.header?.resultCode !== "00")
    throw new PublicDataError("API");

  const body = root.response.body;
  const raw = body && body.items ? body.items.item : undefined;
  const items = raw === undefined ? [] : Array.isArray(raw) ? raw : [raw];
  return { items, totalCount: Number(body?.totalCount ?? items.length) };
}

/** 실패 원인 종류만 남긴다 (이름·키는 남기지 않음) */
export function logLookupError(source: string, err: unknown) {
  console.warn("[publicData] 조회 실패", {
    source,
    kind: err instanceof PublicDataError ? err.kind : "UNKNOWN",
  });
}
