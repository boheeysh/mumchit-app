// 가상자산사업자 신고 목록 갱신: npm run update:vasp
// 금융정보분석원(FIU) 공지 '가상자산사업자 신고 현황'(매월 말 갱신) 본문에서
// 신고수리된 사업자 이름과 기준일을 읽어 src/lib/publicData/vaspList.ts 를 새로 쓴다.
// 분석할 때마다 FIU를 부르지 않으려고 목록을 코드에 넣어 둔다. 한 달에 한 번 직접 실행한다.
import fs from "node:fs";
import path from "node:path";

const BASE = "https://www.kofiu.go.kr";
const HEADERS = { "User-Agent": "Mozilla/5.0" };
const OUT = path.join(process.cwd(), "src/lib/publicData/vaspList.ts");

async function get(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: HEADERS,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.text();
}

/** 첫 화면 메뉴에서 '가상자산사업자 신고현황' 공지 번호를 찾는다 (바뀔 수 있어서) */
async function findNoticeNo(): Promise<string> {
  const html = await get(`${BASE}/kor/main.do`);
  // <a href="javascript:linkBoard({secd: '0007',orderNo:'194',...});"> … 가상자산사업자<br>신고현황
  const m = html.match(
    /linkBoard\(\{\s*secd:\s*'0007'\s*,\s*orderNo:\s*'(\d+)'[^}]*\}\);?"\s*>(?:(?!<\/a>)[\s\S])*?가상자산사업자\s*(?:<br\s*\/?>)?\s*신고현황/,
  );
  if (!m) throw new Error("첫 화면에서 '가상자산사업자 신고현황' 메뉴를 찾지 못했어요");
  return m[1];
}

/** 'DSRV(디에스알브이)' → { name: 'DSRV', aliases: ['디에스알브이'] } */
function splitName(raw: string): { name: string; aliases: string[] } {
  const m = raw.match(/^(.+?)\s*\(([^)]+)\)$/);
  return m
    ? { name: m[1].trim(), aliases: [m[2].trim()] }
    : { name: raw.trim(), aliases: [] };
}

async function main() {
  const no = await findNoticeNo();
  const detail = JSON.parse(
    await get(
      `${BASE}/cmn/board/selectBoardDetail.do?ntcnYardOrdrNo=${no}&seCd=0007`,
    ),
  ) as { result?: { ntcnYardSjNm?: string; ntcnYardCn?: string } };
  const body = (detail.result?.ntcnYardCn ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");

  const m = body.match(
    /신고수리가 결정된 사업자\s*:\s*(.+?)\s*등\s*(\d+)\s*개사\s*\(\s*(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.?\s*기준/,
  );
  if (!m) throw new Error("공지 본문에서 사업자 목록 문장을 찾지 못했어요");
  const [, list, count, y, mo, d] = m;
  const entries = list.split(/\s*,\s*/).filter(Boolean).map(splitName);
  if (entries.length !== Number(count))
    throw new Error(
      `이름 ${entries.length}개를 읽었는데 공지에는 ${count}개사라고 적혀 있어요. 본문 형식을 확인하세요.`,
    );
  const basDt = `${y}${mo.padStart(2, "0")}${d.padStart(2, "0")}`;

  const file = `// 자동 생성 파일: npm run update:vasp 로 새로 쓴다. 직접 고치지 않는다.
// 출처: 금융정보분석원 공지 '${detail.result?.ntcnYardSjNm ?? "가상자산사업자 신고 현황"}'
// 신고수리가 결정된 가상자산사업자(거래소·지갑·보관업자) 이름. 괄호 안 이름은 aliases로 둔다.

export const VASP_BAS_DT = "${basDt}";
export const VASP_NOTICE_URL =
  "${BASE}/kor/notification/notice_view.do?ntcnYardOrdrNo=${no}";

export const VASP_LIST: { name: string; aliases: string[] }[] = ${JSON.stringify(entries, null, 2)};
`;
  fs.writeFileSync(OUT, file);
  console.log(`저장: ${path.relative(process.cwd(), OUT)} (${entries.length}개사, ${basDt} 기준)`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
