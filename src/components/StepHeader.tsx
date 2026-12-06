// 몇 번째 단계인지 알려 주는 줄. '처음으로' 버튼은 맨 위 고정 줄(TopBar)에 있다
type StepHeaderProps = {
  step: 1 | 2 | 3;
  /** 결과 화면처럼 진한 띠 위에 올라갈 때 */
  onDark?: boolean;
};

export default function StepHeader({ step, onDark = false }: StepHeaderProps) {
  return (
    <span
      className={`text-[16px] font-bold ${onDark ? "text-[#FFD9CF]" : "text-[#5B6470]"}`}
    >
      {step} / 3 단계
    </span>
  );
}
