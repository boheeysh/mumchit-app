// 사기 진행 단계 표시: 6단계 중 지금 단계를 강조하고, 근거 문장과 다음에 올 요구(고정 글)를 보여 준다.
import { SCAM_STAGES, type StageInfo } from "@/lib/analysis";
import { STAGE_GUIDE } from "@/lib/stages";

export default function StageTrack({ stage }: { stage: StageInfo }) {
  const current = SCAM_STAGES.indexOf(stage.stage);
  const guide = STAGE_GUIDE[stage.stage];
  return (
    <section
      aria-labelledby="stage-title"
      className="flex flex-col gap-[12px] rounded-[18px] bg-white p-[18px]"
    >
      <h2 id="stage-title" className="m-0 text-[19px] leading-[1.4] font-black">
        지금 ‘{stage.stage}’ 단계로 보여요
        <span className="block text-[16px] font-bold text-sub">
          흔한 사기 흐름 6단계 중 {current + 1}단계
        </span>
      </h2>

      <ol className="m-0 flex list-none flex-col gap-[4px] p-0">
        {SCAM_STAGES.map((s, i) => {
          const now = i === current;
          const past = i < current;
          return (
            <li
              key={s}
              aria-current={now ? "step" : undefined}
              className={`flex min-h-[40px] items-center gap-[10px] rounded-[12px] px-[10px] ${
                now ? "bg-signal" : ""
              }`}
            >
              <span
                className={`flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full text-[14px] font-black ${
                  now
                    ? "bg-ink text-signal"
                    : past
                      ? "bg-ink text-white"
                      : "border-2 border-[#D9D4C7] text-[#8A8F96]"
                }`}
              >
                {i + 1}
              </span>
              <span
                className={`text-[17px] ${now ? "font-black text-ink" : past ? "font-bold text-ink" : "text-[#6B7079]"}`}
              >
                {s}
                {now && <span className="sr-only"> (지금 단계)</span>}
              </span>
            </li>
          );
        })}
      </ol>

      <p className="m-0 text-[17px] leading-[1.6]">
        <span className="font-bold">{guide.summary}</span>예요. 메시지의{" "}
        <span className="rounded-[4px] bg-[#FFE29A] px-[4px] py-[2px]">
          {`“${stage.quote}”`}
        </span>
        에서 보여요.
      </p>
      <p className="m-0 text-[17px] leading-[1.6]">
        <span className="font-bold">다음엔 보통: </span>
        {guide.next}
      </p>
      <p className="m-0 flex gap-[8px] text-[17px] leading-[1.6] font-bold">
        <span aria-hidden="true" className="text-danger">
          ▶
        </span>
        <span>{guide.todo}</span>
      </p>
      <p className="m-0 text-[14px] leading-[1.6] text-[#5B6470]">
        받은 메시지만 보고 짐작한 단계예요. 여러 날 받은 메시지를 함께 넣으면 더
        정확해져요.
      </p>
    </section>
  );
}
