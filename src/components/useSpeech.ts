"use client";

// 소리로 읽어 주기 훅. 기기 안 한국어 음성이 없으면 supported=false (버튼을 숨긴다).
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { SPEECH_RATE, pickKoreanVoice, splitForSpeech } from "@/lib/speech";

const synth = () =>
  typeof window !== "undefined" && "speechSynthesis" in window
    ? window.speechSynthesis
    : null;

// 음성 목록은 늦게 채워지므로 voiceschanged를 구독한다. 비교가 쉬운 voiceURI(문자열)를 값으로 쓴다.
function subscribe(cb: () => void) {
  const s = synth();
  s?.addEventListener("voiceschanged", cb);
  return () => s?.removeEventListener("voiceschanged", cb);
}
const getVoiceUri = () => {
  const s = synth();
  return s ? (pickKoreanVoice(s.getVoices())?.voiceURI ?? null) : null;
};
const getServerVoiceUri = () => null;

export function useSpeech() {
  const voiceUri = useSyncExternalStore(
    subscribe,
    getVoiceUri,
    getServerVoiceUri,
  );
  const [speaking, setSpeaking] = useState(false);
  const runId = useRef(0);

  const stop = useCallback(() => {
    runId.current++;
    synth()?.cancel();
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    (parts: string[]) => {
      const s = synth();
      const voice = s?.getVoices().find((v) => v.voiceURI === voiceUri);
      if (!s || !voice) return;
      s.cancel(); // 다른 곳에서 읽던 것은 멈춘다
      const id = ++runId.current;
      const chunks = parts.flatMap((p) => splitForSpeech(p));
      if (chunks.length === 0) return;
      setSpeaking(true);
      chunks.forEach((text, i) => {
        const u = new SpeechSynthesisUtterance(text);
        u.voice = voice;
        u.lang = voice.lang;
        u.rate = SPEECH_RATE;
        const done = () => {
          if (runId.current === id) setSpeaking(false);
        };
        if (i === chunks.length - 1) u.onend = done;
        u.onerror = done;
        s.speak(u);
      });
    },
    [voiceUri],
  );

  // 화면을 떠나면 읽기를 멈춘다
  useEffect(() => () => synth()?.cancel(), []);

  return { supported: voiceUri !== null, speaking, speak, stop };
}
