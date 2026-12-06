// 서버 전용. 사진 속 글자를 받아쓰기만 한다 (분석·판단은 /api/analyze 가 한다).
// 사진과 받아쓴 글은 저장하거나 로그로 남기지 않는다 (절대 원칙 7).
import OpenAI from "openai";
import { checkRateLimit, rateLimited } from "@/lib/server/rateLimit";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGES,
  MAX_IMAGE_BYTES,
  MAX_TOTAL_IMAGE_BYTES,
  type ReadImageErrorCode,
} from "@/lib/analysis";
import { READ_IMAGE_PROMPT, READ_IMAGE_SCHEMA } from "@/lib/prompts";

export const maxDuration = 60;

const fail = (status: number, code: ReadImageErrorCode) =>
  Response.json({ error: code }, { status });

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL;
  if (!apiKey || !model) return fail(500, "NOT_CONFIGURED");

  // IP당 1시간 20번 (두 API 합산)
  const retryAfter = checkRateLimit(request);
  if (retryAfter !== null) return rateLimited(retryAfter);

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_TOTAL_IMAGE_BYTES + 64 * 1024)
    return fail(413, "TOO_LARGE");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "BAD_REQUEST");
  }

  const files = form
    .getAll("images")
    .filter((v): v is File => v instanceof File);
  if (files.length === 0) return fail(400, "NO_IMAGES");
  if (files.length > MAX_IMAGES) return fail(400, "TOO_MANY");

  let total = 0;
  for (const f of files) {
    if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(f.type)) {
      return fail(415, "BAD_TYPE");
    }
    if (f.size > MAX_IMAGE_BYTES) return fail(413, "TOO_LARGE");
    total += f.size;
  }
  if (total > MAX_TOTAL_IMAGE_BYTES) return fail(413, "TOO_LARGE");

  const images = await Promise.all(
    files.map(async (f, i) => [
      { type: "input_text" as const, text: `사진 ${i + 1}` },
      {
        type: "input_image" as const,
        detail: "high" as const,
        image_url: `data:${f.type};base64,${Buffer.from(await f.arrayBuffer()).toString("base64")}`,
      },
    ]),
  );

  const client = new OpenAI({ apiKey, timeout: 55_000, maxRetries: 1 });

  try {
    const response = await client.responses.create({
      model,
      instructions: READ_IMAGE_PROMPT,
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: `사진 ${files.length}장의 글자를 순서대로 받아써 주세요.`,
            },
            ...images.flat(),
          ],
        },
      ],
      store: false,
      text: {
        format: {
          type: "json_schema",
          name: "transcript",
          strict: true,
          schema: READ_IMAGE_SCHEMA as unknown as Record<string, unknown>,
        },
      },
    });

    const raw = JSON.parse(response.output_text) as {
      readable?: unknown;
      transcript?: unknown;
    };
    const transcript =
      typeof raw.transcript === "string" ? raw.transcript.trim() : "";
    if (raw.readable !== true || transcript === "")
      return fail(422, "UNREADABLE");

    return Response.json(
      { transcript },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    const status = err instanceof OpenAI.APIError ? err.status : undefined;
    console.error("[read-image] AI 호출 실패", {
      name: err instanceof Error ? err.name : "Unknown",
      status,
    });
    if (status === 429) return fail(503, "BUSY");
    return fail(502, "AI_FAILED");
  }
}
