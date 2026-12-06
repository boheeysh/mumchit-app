// 서버 전용: 질문 하나에 답한다 (/api/chat 과 평가 스크립트가 함께 쓴다).
import "server-only";
import type OpenAI from "openai";
import type { ChatContext, ChatMessage } from "@/lib/chat";
import { CHAT_PROMPT, buildChatInput } from "@/lib/chatPrompt";
import { checkChatAnswer, type ChatCheck } from "@/lib/chatGuard";

export async function answerQuestion(
  client: OpenAI,
  model: string,
  question: string,
  history: ChatMessage[],
  context: ChatContext | null,
): Promise<ChatCheck & { raw: string }> {
  const response = await client.responses.create({
    model,
    instructions: CHAT_PROMPT,
    input: buildChatInput(question, history, context),
    store: false,
  });
  const raw = response.output_text ?? "";
  // 인용은 받은 메시지나 질문에 있는 글만 허용한다
  return { ...checkChatAnswer(raw, [context?.text ?? "", question]), raw };
}
