import { BackIcon } from "./Icons";

type StepHeaderProps = {
  step: 1 | 2 | 3;
  onBack: () => void;
  backLabel?: string;
  /** 결과 화면처럼 진한 띠 위에 올라갈 때 */
  onDark?: boolean;
};

export default function StepHeader({
  step,
  onBack,
  backLabel = "뒤로",
  onDark = false,
}: StepHeaderProps) {
  return (
    <div className="flex h-[48px] items-center justify-between">
      <button
        type="button"
        onClick={onBack}
        aria-label={backLabel}
        className="flex h-[44px] w-[44px] items-center justify-start"
      >
        <BackIcon
          size={26}
          color={onDark ? "#FFFFFF" : "#1B1F24"}
          strokeWidth={2.2}
        />
      </button>
      <span
        className={`text-[16px] font-bold ${onDark ? "text-[#FFD9CF]" : "text-[#5B6470]"}`}
      >
        {step} / 3 단계
      </span>
      <div className="w-[44px]" />
    </div>
  );
}
