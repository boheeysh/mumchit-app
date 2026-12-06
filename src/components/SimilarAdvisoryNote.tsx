// 유사투자자문업자 법 안내 상자 (고정 글). 결과 화면과 안내 페이지에서 같이 쓴다.
import { FINE_FALLBACK, fineSimilarAdvisoryUrl } from "@/lib/fine";
import { SIMILAR_ADVISORY_NOTE } from "@/lib/guide";

export default function SimilarAdvisoryNote({
  companyName = null,
}: {
  companyName?: string | null;
}) {
  return (
    <div className="flex flex-col gap-[10px] rounded-[18px] border-2 border-signal bg-[#FFF8E6] p-[18px]">
      <p className="m-0 text-[18px] leading-[1.45] font-black">
        {SIMILAR_ADVISORY_NOTE.title}
      </p>
      <p className="m-0 text-[17px] leading-[1.7]">
        {SIMILAR_ADVISORY_NOTE.body}
      </p>
      <a
        href={fineSimilarAdvisoryUrl(companyName)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-[56px] items-center justify-center rounded-[14px] bg-white px-[12px] text-center text-[17px] font-bold text-ink no-underline shadow-[0_2px_0_#E4DFD3]"
      >
        {SIMILAR_ADVISORY_NOTE.linkLabel}
      </a>
      <p className="m-0 text-[16px] leading-[1.6] text-sub">{FINE_FALLBACK}</p>
    </div>
  );
}
