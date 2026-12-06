"use client";

import { useState } from "react";
import { fineFinancialCompanyUrl, fineSimilarAdvisoryUrl } from "@/lib/fine";

const TOOLS = [
  ["findListedStock", "상장 종목 확인"],
  ["findFinancialCompany", "금융회사 확인"],
  ["findAdvisoryFirm", "투자자문사 확인"],
  ["getRecentPrice", "최근 주가"],
  ["findCryptoExchange", "가상자산 거래소 확인"],
] as const;

type Tool = (typeof TOOLS)[number][0];

export default function DevTools() {
  const [name, setName] = useState("삼성전자");
  const [busy, setBusy] = useState<Tool | null>(null);
  const [results, setResults] = useState<Partial<Record<Tool, unknown>>>({});

  const run = async (tool: Tool) => {
    setBusy(tool);
    try {
      const res = await fetch("/api/dev/tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tool, name }),
      });
      const data = await res.json().catch(() => ({ http: res.status }));
      setResults((r) => ({ ...r, [tool]: data }));
    } catch (err) {
      setResults((r) => ({ ...r, [tool]: { fetchError: String(err) } }));
    } finally {
      setBusy(null);
    }
  };

  return (
    <main className="mx-auto w-full max-w-[720px] p-[24px]">
      <h1 className="text-[22px] font-black">
        공공데이터 도구 시험 (개발 전용)
      </h1>
      <div className="mt-[16px] flex gap-[8px]">
        <label htmlFor="name" className="sr-only">
          이름
        </label>
        <input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="h-[48px] grow rounded-[12px] border-2 border-[#D9D4C7] bg-white px-[12px] text-[17px]"
        />
        <button
          type="button"
          onClick={() => TOOLS.forEach(([t]) => run(t))}
          className="h-[48px] rounded-[12px] bg-ink px-[16px] text-[16px] font-bold text-white"
        >
          4개 모두
        </button>
      </div>
      <p className="mt-[8px] text-[15px] text-sub">
        파인:{" "}
        <a
          className="underline"
          href={fineFinancialCompanyUrl(name)}
          target="_blank"
          rel="noreferrer"
        >
          제도권 금융회사 조회
        </a>{" "}
        ·{" "}
        <a
          className="underline"
          href={fineSimilarAdvisoryUrl(name)}
          target="_blank"
          rel="noreferrer"
        >
          유사투자자문업자 조회
        </a>
      </p>

      {TOOLS.map(([tool, label]) => (
        <section key={tool} className="mt-[20px]">
          <button
            type="button"
            onClick={() => run(tool)}
            disabled={busy === tool}
            className="h-[48px] rounded-[12px] border-2 border-ink bg-white px-[16px] text-[16px] font-bold disabled:opacity-50"
          >
            {label} · {tool}
          </button>
          {tool in results && (
            <pre
              data-testid={`result-${tool}`}
              className="mt-[8px] overflow-x-auto rounded-[12px] bg-ink p-[12px] text-[13px] leading-[1.5] text-paper"
            >
              {JSON.stringify(results[tool], null, 2)}
            </pre>
          )}
        </section>
      ))}
    </main>
  );
}
