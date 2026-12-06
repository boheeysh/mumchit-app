# 공공데이터포털 금융위원회 API

인증키는 `.env.local`의 `DATA_GO_KR_KEY`(일반 인증키, Decoding)를 쓴다. **이 파일에 키 값을 적지 않는다.**
금융위원회 API는 실시간이 아니고, 기준일 다음 영업일 오후 1시 이후에 갱신된다.
금융회사기본정보는 기준일(basDt)을 꼭 줘야 해서, 서버가 처음 뜰 때 최근 평일 3일을 동시에 물어(없으면 그 앞 평일 7일) 데이터가 있는 가장 최근 날을 고르고 6시간 기억한다. 호출 한 번에 약 1.7초라 하루씩 차례로 물으면 주말·연휴 뒤에 도구 시간 9초를 넘기고, 8개를 한꺼번에 보내면 배포 서버(해외)에서 실패했다. 함수는 서울 리전(`vercel.json`의 `icn1`)에서 실행한다. 동시에 불린 조회는 이 기준일 찾기를 함께 기다린다.

## 1. KRX상장종목정보 (확인됨)

- 호출 주소: `https://apis.data.go.kr/1160100/GetKrxListedInfoService_V2/getItemInfo_V2`
- 요청변수: serviceKey, resultType=json, numOfRows, pageNo, basDt, beginBasDt, itmsNm, likeItmsNm, corpNm, likeCorpNm
- 응답 필드: basDt, srtnCd(예: A005930), isinCd, mrktCtg, itmsNm, crno, corpNm(예: 삼성전자(주))

## 2. 주식시세정보 (확인됨)

- 호출 주소: `https://apis.data.go.kr/1160100/GetStockSecuritiesInfoService_V2/getStockPriceInfo_V2`
- 요청변수: serviceKey, resultType=json, numOfRows, pageNo, basDt, beginBasDt, itmsNm(종목명 일치), likeItmsNm(종목명 포함)
- 응답 필드: basDt, srtnCd(예: 005930), isinCd, itmsNm, mrktCtg, clpr(종가), vs(대비), fltRt(등락률),
  mkp(시가), hipr(고가), lopr(저가), trqu(거래량), trPrc(거래대금), lstgStCnt(상장주식수), mrktTotAmt(시가총액)

## 3. 금융회사기본정보 (확인됨)

- 호출 주소: `https://apis.data.go.kr/1160100/service/GetFnCoBasiInfoService/getFnCoOutl` (금융회사기업개요조회)
- 요청변수: serviceKey, resultType=json, numOfRows, pageNo, basDt, fncoNm
- 응답 필드: basDt, crno, fncoNm(예: 삼성증권(주)), fncoEnsnNm, isinCd, fncoRprNm(대표자), corpRegMrktDcdNm(유가 등),
  bzno, fncoAdr, fncoHmpgUrl, fncoTlno, fncoEstbDt, sicCd, fssCorpUnqNo 등
- 실제 동작 (2026-12-04 확인):
  - `fncoNm`은 **포함 검색**이다 ("삼성" → 삼성증권(주), 삼성생명보험(주) 등 14건).
  - `beginBasDt`는 무시된다. `basDt`를 안 주면 2020-04-08부터 모든 날짜가 섞여 나온다 → **반드시 basDt 지정**.
  - 하루 목록은 약 1,100곳. 은행·증권·보험·자산운용 외에 (주)한화·삼성물산(주) 같은 금융그룹 계열 회사도 들어 있다.
  - 응답이 1.5~6초로 느리다.

## (참고) 기업기본정보 — 이번 도구에는 쓰지 않음

- 호출 주소: `https://apis.data.go.kr/1160100/service/GetCorpBasicInfoService_V2/getCorpOutline_V2` (기업개요조회, 요청변수 corpNm)
- 그 밖의 기능: getAffiliate_V2(계열회사조회), getConsSubsComp_V2(연결대상종속기업조회)
- 공시 대상 회사 전체의 개요라서 금융회사 여부는 알 수 없다.

## 4. 금융통계투자자문사정보 — 폐기됨, 대안 사용

- `https://apis.data.go.kr/1160100/service/GetInveAdviCompInfoService` 는 폐기된 API다.
- 대안: 3번 금융회사기본정보의 하루 목록 중 이름에 '투자자문'(약 80곳)·'투자일임'(약 5곳)이 들어간 회사를
  투자자문사 목록으로 쓴다 (`findAdvisoryFirm`, 서버 메모리 24시간 캐시).
- 한계: 파인의 '투자자문회사' 목록은 622곳이라 공공데이터 쪽이 훨씬 적다. 이름에 '투자자문'이 없는 회사는 빠지고,
  예전 이름이 남아 있을 수 있다. 리딩방 업체 대부분인 '유사투자자문업자'는 이 목록에 없다.
  → 못 찾으면 '목록에서 확인되지 않음' + 파인 검색 링크를 꼭 보여준다.

## 5. 파인 검색 페이지 (GET, 이름을 붙이면 결과가 바로 열림 — 2026-12-04 확인)

- 제도권 금융회사 조회: `https://fine.fss.or.kr/fine/fncco/systemFncCo/list.do?menuNo=900038&searchStr={이름}`
  (분류 필터 `searchTyin=투자자문회사` 등도 있음)
- 유사투자자문업자 조회: `https://fine.fss.or.kr/fine/fncco/invsmCnsut/list.do?menuNo=900520&searchCnd=1&searchStr={업체명}`
- 코드: `src/lib/fine.ts`

## 6. 가상자산사업자 신고 현황 (금융정보분석원) — 공공데이터포털에 없음, 공지에서 받아 둠

- 공공데이터포털에는 신고 목록이 없다 (2026-12-05 확인, '가상자산사업자' 검색 결과 2건 모두 다른 자료).
- 금융정보분석원(FIU) 공지 '가상자산사업자 신고 현황(YYYY.MM.DD. 기준)'에 신고수리된 사업자 이름이 본문에 있다. 매월 말 갱신.
  - 공지 번호: 첫 화면 메뉴 `linkBoard({secd:'0007', orderNo:'194'})` (번호는 바뀔 수 있어 스크립트가 매번 찾는다)
  - 본문 JSON: `GET https://www.kofiu.go.kr/cmn/board/selectBoardDetail.do?ntcnYardOrdrNo={번호}&seCd=0007` → `result.ntcnYardCn`
  - 화면 링크(GET 가능): `https://www.kofiu.go.kr/kor/notification/notice_view.do?ntcnYardOrdrNo={번호}`
  - 첨부 엑셀은 서버에서 받으면 "정상적인 파일 다운로드 방법이 아닙니다"로 막힌다 → 쓰지 않는다.
- 분석할 때 FIU를 부르지 않는다. `npm run update:vasp`로 본문의 이름·기준일을 `src/lib/publicData/vaspList.ts`에 써 두고 그 목록을 조회한다 (한 달에 한 번 직접 실행).
- 공지에는 한글 이름만 있어 UPBIT 같은 영문 표기는 `cryptoExchange.ts`의 `EXTRA_ALIASES`에서 손으로 짝짓는다.
- 결과: 이름이 같으면 '확인됨', 등록 이름 일부만 겹치면(업비트글로벌 등) '목록에서 확인되지 않음' + 겹친 이름 안내.
  목록에 있어도 '진짜 거래소 이름을 빌린 가짜 사이트' 안내를 고정 문장으로 붙인다.

## 7. 유사투자자문업자 — 공공데이터 없음, 자동 조회 안 함

- 공공데이터포털에 데이터가 없다 (2026-12-05 '유사투자자문업' 검색 0건).
- 파인 '유사투자자문업자 조회' 화면에만 있고, 서버에서 몇 번 부르자 응답이 끊겼다 → 자동 조회하지 않는다.
- 신고만 하면 되는 업이라 목록에 있어도 믿을 수 있다는 뜻이 아니다. 대신 '1:1 종목 상담' 신호에
  고정 법 안내(`SIMILAR_ADVISORY_NOTE`)와 파인 조회 링크를 보여 준다.
