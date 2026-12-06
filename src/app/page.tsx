"use client";

import { useEffect, useRef, useState } from "react";
import HomeScreen from "@/components/screens/HomeScreen";
import InputPanel from "@/components/InputPanel";
import ChatPanel from "@/components/ChatPanel";
import ReviewScreen from "@/components/screens/ReviewScreen";
import ResultScreen from "@/components/screens/ResultScreen";
import { maskSensitive } from "@/lib/mask";
import {
  MAX_IMAGES,
  type AnalysisResult,
  type AnalyzeStep,
} from "@/lib/analysis";
import { AnalyzeError, analyzeText, readImages } from "@/lib/analyzeClient";
import { PhotoError, preparePhoto, revokePhoto, type Photo } from "@/lib/image";
import { createProgressPacer } from "@/lib/progressPacer";
import {
  GENERAL_SUGGESTIONS,
  MAX_HISTORY,
  MAX_HISTORY_TEXT,
  MAX_QUESTIONS,
  SENT_MONEY_ANSWER,
  SENT_MONEY_QUESTION,
  resultSuggestions,
  toChatContext,
  type ChatMessage,
} from "@/lib/chat";
import { ChatError, askChat } from "@/lib/chatClient";
import { VERDICTS } from "@/lib/verdict";

type Step = "home" | "review" | "result";

const FALLBACK_ERROR = "지금은 확인이 어려워요. 잠시 후 다시 시도해 주세요.";

// 사진·입력·결과·대화는 이 컴포넌트의 state에만 있다. 서버는 읽고 분석·답변만 하고 저장하지 않는다.
export default function Home() {
  const [step, setStep] = useState<Step>("home");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [pastedText, setPastedText] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [reviewText, setReviewText] = useState("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<AnalyzeStep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  /** 분석에 실제로 보낸 글 (가린 뒤). 대화에서 결과와 함께 보낸다 */
  const [analyzedText, setAnalyzedText] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  // ── 묻기(대화) ──
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatAsked, setChatAsked] = useState(0);
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  /** 진행 중인 요청(사진 읽기·분석)을 멈춘다 */
  const cancelRequest = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setReading(false);
  };

  /** 요청 하나를 시작하고, 뒤로 가기 등으로 취소되면 결과를 버린다 */
  const startRequest = () => {
    cancelRequest();
    const controller = new AbortController();
    abortRef.current = controller;
    return controller;
  };
  const finishRequest = (controller: AbortController) => {
    if (abortRef.current !== controller) return false;
    abortRef.current = null;
    return true;
  };

  // ── 사진 ─────────────────────────────────────────────
  const addFiles = async (files: File[]) => {
    const room = MAX_IMAGES - photos.length;
    setPhotoNotice(
      files.length > room
        ? `사진은 ${MAX_IMAGES}장까지 올릴 수 있어요. 앞의 ${room}장만 넣었어요.`
        : null,
    );
    setReadError(null);
    setPreparing(true);
    const added: Photo[] = [];
    for (const f of files.slice(0, room)) {
      try {
        added.push(await preparePhoto(f)); // 긴 변 1600px 이하 JPEG로 줄인다
      } catch (err) {
        setPhotoNotice(
          err instanceof PhotoError
            ? err.message
            : "사진을 열지 못했어요. 다시 골라 주세요.",
        );
      }
    }
    setPhotos((prev) => [...prev, ...added].slice(0, MAX_IMAGES));
    setPreparing(false);
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) revokePhoto(target);
      return prev.filter((p) => p.id !== id);
    });
    setPhotoNotice(null);
    setReadError(null);
  };

  const replacePhoto = (id: string, next: Photo) => {
    setPhotos((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        revokePhoto(p);
        return next;
      }),
    );
    setReadError(null);
  };

  // ── ② → ③ ───────────────────────────────────────────
  const showReview = (source: string) => {
    // 화면에 보여주기 전(=서버로 분석을 보내기 전)에 브라우저에서 가린다
    setReviewText(maskSensitive(source));
    setError(null);
    setStep("review");
  };

  const goReview = async () => {
    const pasted = pastedText.trim();
    if (photos.length === 0) {
      showReview(pasted);
      return;
    }
    const controller = startRequest();
    setReading(true);
    setReadError(null);
    try {
      const transcript = await readImages(
        photos.map((p) => p.blob),
        controller.signal,
      );
      // 사진에서 읽은 글 뒤에 붙여 넣은 글을 잇는다 (③에서 한꺼번에 확인·수정)
      showReview([transcript.trim(), pasted].filter(Boolean).join("\n\n"));
    } catch (err) {
      if (controller.signal.aborted) return;
      setReadError(err instanceof AnalyzeError ? err.message : FALLBACK_ERROR);
    } finally {
      if (finishRequest(controller)) setReading(false);
    }
  };

  // ── ③ → ④ ───────────────────────────────────────────
  const runAnalysis = async () => {
    const controller = startRequest();
    // 서버가 보내는 실제 진행 단계를, 문구마다 최소 0.9초씩 보여 준다
    const pacer = createProgressPacer<AnalyzeStep>((step) => {
      if (abortRef.current === controller) setProgress(step);
    });
    controller.signal.addEventListener("abort", () => pacer.stop());
    setLoading(true);
    setProgress("reading");
    setError(null);
    // ③에서 고치며 새로 적은 번호도 보내기 직전에 다시 가린다
    const text = maskSensitive(reviewText);
    if (text !== reviewText) setReviewText(text);
    try {
      const data = await analyzeText(text, controller.signal, (step) =>
        pacer.push(step),
      );
      await pacer.drain(); // 실행한 단계 문구를 다 보여 준 뒤 결과로 넘어간다
      if (controller.signal.aborted) return;
      setResult(data);
      setAnalyzedText(text);
      setChatError(null);
      setStep("result");
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err instanceof AnalyzeError ? err.message : FALLBACK_ERROR);
    } finally {
      pacer.stop();
      if (finishRequest(controller)) {
        setLoading(false);
        setProgress(null);
      }
    }
  };

  const goHome = () => {
    cancelRequest();
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    setChatMessages([]);
    setChatAsked(0);
    setChatSending(false);
    setChatError(null);
    setAnalyzedText("");
    setStep("home");
    photos.forEach(revokePhoto);
    setPhotos([]);
    setPhotoNotice(null);
    setReadError(null);
    setPastedText("");
    setReviewText("");
    setAgreed(false);
    setError(null);
    setResult(null);
  };

  // ── 묻기 ─────────────────────────────────────────────
  const ask = async (raw: string) => {
    if (chatSending) return;
    // 질문에 적은 전화번호·계좌번호도 보여주기·보내기 전에 가린다
    const question = maskSensitive(raw);
    setChatError(null);
    // 정확해야 하는 안내는 AI 대신 고정 답 (질문 수에 세지 않는다)
    if (question === SENT_MONEY_QUESTION) {
      setChatMessages((prev) => [
        ...prev,
        { role: "user", text: question },
        { role: "assistant", text: SENT_MONEY_ANSWER },
      ]);
      return;
    }
    if (chatAsked >= MAX_QUESTIONS) return;
    const history = chatMessages
      .slice(-MAX_HISTORY)
      .map((m) => ({ ...m, text: m.text.slice(0, MAX_HISTORY_TEXT) }));
    setChatMessages((prev) => [...prev, { role: "user", text: question }]);
    setChatAsked((n) => n + 1);
    setChatSending(true);
    const controller = new AbortController();
    chatAbortRef.current = controller;
    try {
      const answer = await askChat(
        {
          question,
          history,
          context:
            step === "result" && result
              ? toChatContext(analyzedText, result)
              : null,
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setChatMessages((prev) => [...prev, { role: "assistant", text: answer }]);
    } catch (err) {
      if (controller.signal.aborted) return;
      // 답을 못 받은 질문은 세지 않는다
      setChatAsked((n) => Math.max(0, n - 1));
      setChatError(err instanceof ChatError ? err.message : FALLBACK_ERROR);
    } finally {
      if (chatAbortRef.current === controller) {
        chatAbortRef.current = null;
        setChatSending(false);
      }
    }
  };

  const chatPanel = (
    <ChatPanel
      messages={chatMessages}
      suggestions={
        step === "result" && result
          ? resultSuggestions(result.verdict === VERDICTS.RISK_FOUND)
          : GENERAL_SUGGESTIONS
      }
      hasContext={step === "result" && !!result}
      sending={chatSending}
      error={chatError}
      remaining={MAX_QUESTIONS - chatAsked}
      onAsk={ask}
      sticky
    />
  );

  const home = (
    <HomeScreen
      input={
        <InputPanel
          photos={photos}
          onAddFiles={addFiles}
          onRemovePhoto={removePhoto}
          onReplacePhoto={replacePhoto}
          preparing={preparing}
          photoNotice={photoNotice}
          reading={reading}
          readError={readError}
          pastedText={pastedText}
          onPastedTextChange={setPastedText}
          agreed={agreed}
          onAgreedChange={setAgreed}
          onNext={goReview}
        />
      }
      chat={chatPanel}
    />
  );

  switch (step) {
    case "home":
      return home;
    case "review":
      return (
        <ReviewScreen
          text={reviewText}
          onTextChange={setReviewText}
          onBack={() => {
            cancelRequest();
            setError(null);
            setStep("home");
          }}
          onConfirm={runAnalysis}
          loading={loading}
          progress={progress}
          error={error}
        />
      );
    case "result":
      // 보여줄 결과가 없으면 빈 화면 대신 첫 화면으로
      return result ? (
        <ResultScreen
          result={result}
          original={analyzedText}
          onHome={goHome}
          chat={chatPanel}
        />
      ) : (
        home
      );
  }
}
