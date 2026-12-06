// 개발 전용: 사실 확인 도구 5개를 시험한다. 배포 환경에서는 404.
import {
  findAdvisoryFirm,
  findCryptoExchange,
  findFinancialCompany,
  findListedStock,
  getRecentPrice,
} from "@/lib/publicData";

const TOOLS = {
  findListedStock,
  findFinancialCompany,
  findAdvisoryFirm,
  getRecentPrice,
  findCryptoExchange,
} as const;

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") {
    return new Response("Not Found", { status: 404 });
  }
  const { tool, name } = (await request.json().catch(() => ({}))) as {
    tool?: string;
    name?: string;
  };
  if (!tool || !(tool in TOOLS) || typeof name !== "string" || !name.trim()) {
    return Response.json({ error: "tool과 name이 필요해요" }, { status: 400 });
  }
  const started = Date.now();
  const result = await TOOLS[tool as keyof typeof TOOLS](name);
  return Response.json({ ...result, _ms: Date.now() - started });
}
