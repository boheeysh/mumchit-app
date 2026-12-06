"use client";

// 결과를 가족에게 보내기: 전화 / 카카오톡(글 복사 후 앱 열기) / 문자.
// 가족 전화번호는 이 입력칸에만 있고 저장하거나 서버로 보내지 않는다.
import { useId, useRef, useState, type MouseEvent } from "react";
import type { Signal } from "@/lib/analysis";
import {
  KAKAOTALK_URL,
  buildShareText,
  copyText,
  guideLink,
  isIOS,
  normalizePhone,
  smsHref,
  telHref,
} from "@/lib/familyShare";
import { ChatIcon, MessageIcon, PhoneIcon } from "./Icons";

export default function FamilyShare({ signals }: { signals: Signal[] }) {
  const inputId = useId();
  const noteId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [phoneInput, setPhoneInput] = useState("");
  const [notice, setNotice] = useState("");

  const phone = normalizePhone(phoneInput);
  const phoneTyped = phoneInput.trim() !== "";
  const phoneBad = phoneTyped && !phone;

  // 안내 페이지 주소는 지금 열려 있는 사이트 주소로 붙인다 (결과 화면은 브라우저에서만 그려진다)
  const guideUrl =
    typeof window === "undefined"
      ? undefined
      : guideLink(window.location.origin, signals);
  const text = () => buildShareText(signals, guideUrl);

  const askForNumber = (msg: string) => {
    setNotice(msg);
    inputRef.current?.focus();
  };

  const COPY_FAILED =
    "글을 복사하지 못했어요. 아래 ‘보낼 글 미리 보기’를 열고 글을 길게 눌러 복사해 주세요.";

  // 전화·문자는 진짜 링크(<a href>)로 연다. 휴대폰 브라우저가 가장 확실하게 앱을 열어 준다.
  // 번호가 없거나 틀리면 링크 이동을 막고 입력칸으로 안내한다.
  const onCall = (e: MouseEvent<HTMLAnchorElement>) => {
    if (phone) return setNotice("");
    e.preventDefault();
    askForNumber(
      phoneBad
        ? "전화번호를 다시 확인해 주세요."
        : "위 칸에 가족 전화번호를 적어 주세요.",
    );
  };

  const onSms = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!phoneBad) return setNotice("");
    e.preventDefault();
    askForNumber(
      "전화번호를 다시 확인해 주세요. 비워 두면 받는 사람을 문자 앱에서 고를 수 있어요.",
    );
  };

  // 카카오톡은 글을 넣어 줄 수 없어서 복사부터 시작하고, 기다리지 않고 바로 앱을 연다
  // (기다린 뒤에 열면 아이폰이 '사용자가 누른 것이 아니다'라며 막을 수 있다)
  const onKakao = () => {
    setNotice(
      "글을 복사했어요. 카카오톡에서 가족 채팅방을 열고 입력칸을 길게 눌러 ‘붙여넣기’ 해 주세요.",
    );
    void copyText(text()).then((ok) => {
      if (!ok) setNotice(COPY_FAILED);
    });
  };

  const copyLink = async () => {
    if (!guideUrl) return;
    const ok = await copyText(guideUrl);
    setNotice(
      ok
        ? "사기 수법 안내 링크를 복사했어요. 가족에게 붙여넣어 보내 주세요."
        : "링크를 복사하지 못했어요. 아래 ‘보낼 글 미리 보기’의 맨 아래 주소를 길게 눌러 복사해 주세요.",
    );
  };

  const copyOnly = async () => {
    const ok = await copyText(text());
    setNotice(
      ok ? "글을 복사했어요. 원하는 곳에 붙여넣어 보내 주세요." : COPY_FAILED,
    );
  };

  const button =
    "flex min-h-[64px] items-center justify-center gap-[8px] rounded-[16px] px-[6px] text-[17px] font-bold whitespace-nowrap text-ink no-underline @min-[290px]:flex-col @min-[290px]:gap-[2px] @min-[290px]:text-[16px]";

  return (
    <section
      aria-labelledby={`${inputId}-title`}
      className="flex flex-col gap-[12px] rounded-[20px] bg-white p-[18px] shadow-[0_2px_0_#E4DFD3]"
    >
      <h2
        id={`${inputId}-title`}
        className="m-0 text-[20px] leading-[1.4] font-black"
      >
        가족에게 보여주기
      </h2>
      <p className="m-0 text-[17px] leading-[1.6] text-sub">
        송금 전에 가족과 한 번 더 상의해 보세요. 혼자 결정하지 않는 것만으로도
        피해를 크게 줄일 수 있어요.
      </p>

      <label htmlFor={inputId} className="text-[17px] font-bold">
        가족 전화번호 <span className="font-normal text-sub">(선택)</span>
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="tel"
        inputMode="tel"
        autoComplete="off"
        placeholder="예: 010-1234-5678"
        value={phoneInput}
        onChange={(e) => {
          setPhoneInput(e.target.value);
          setNotice("");
        }}
        aria-describedby={noteId}
        aria-invalid={phoneBad}
        className={`h-[56px] rounded-[14px] border-2 bg-paper px-[14px] text-[19px] text-ink outline-none focus:border-ink ${
          phoneBad ? "border-danger" : "border-[#D9D4C7]"
        }`}
      />
      <p id={noteId} className="m-0 text-[15px] leading-[1.5] text-sub">
        번호는 이 화면에서만 쓰고 저장하지 않아요.
      </p>

      {/* 글자를 크게 키운 휴대폰처럼 칸이 좁으면 세 버튼을 한 줄씩 쌓는다 (글자가 끊기지 않게) */}
      <div className="@container">
        <div className="grid grid-cols-1 gap-[8px] @min-[290px]:grid-cols-3">
          <a
            href={phone ? telHref(phone) : "#"}
            onClick={onCall}
            className={`${button} bg-signal`}
          >
            <PhoneIcon size={22} color="#1B1F24" />
            전화하기
          </a>
          <a
            href={KAKAOTALK_URL}
            onClick={onKakao}
            className={`${button} border-2 border-[#D9D4C7] bg-white`}
          >
            <ChatIcon size={22} color="#1B1F24" />
            카카오톡
          </a>
          <a
            href={smsHref(phone, text(), isIOS())}
            onClick={onSms}
            className={`${button} border-2 border-[#D9D4C7] bg-white`}
          >
            <MessageIcon size={22} color="#1B1F24" />
            문자
          </a>
        </div>
      </div>

      <p
        role="status"
        aria-live="polite"
        className={`m-0 text-[16px] leading-[1.6] font-bold ${notice ? "" : "hidden"}`}
      >
        {notice}
      </p>

      <p className="m-0 hidden text-[15px] leading-[1.6] text-sub lg:block">
        전화·카카오톡·문자 버튼은 휴대폰에서 눌러 주세요. 컴퓨터에서는 ‘글만
        복사하기’나 ‘링크 복사’를 써 주세요.
      </p>

      <details className="group rounded-[14px] bg-paper px-[14px] py-[10px]">
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-[8px] text-[16px] font-bold [&::-webkit-details-marker]:hidden">
          보낼 글 미리 보기
          <span className="shrink-0 text-[15px] whitespace-nowrap text-sub group-open:hidden">
            펼치기
          </span>
          <span className="hidden shrink-0 text-[15px] whitespace-nowrap text-sub group-open:inline">
            접기
          </span>
        </summary>
        <p className="mt-[6px] mb-[8px] text-[16px] leading-[1.6] whitespace-pre-wrap select-text">
          {text()}
        </p>
      </details>
      <div className="@container">
        <div className="grid grid-cols-1 gap-[8px] @min-[260px]:grid-cols-2">
          <button
            type="button"
            onClick={copyOnly}
            className="flex min-h-[56px] items-center justify-center rounded-[14px] bg-[#EDEAE2] px-[8px] text-[17px] font-bold whitespace-nowrap text-ink"
          >
            글만 복사하기
          </button>
          <button
            type="button"
            onClick={copyLink}
            className="flex min-h-[56px] items-center justify-center rounded-[14px] bg-[#EDEAE2] px-[8px] text-[17px] font-bold whitespace-nowrap text-ink"
          >
            링크 복사
          </button>
        </div>
      </div>
    </section>
  );
}
