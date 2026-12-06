// 홈 화면 설치(PWA)용 아이콘 192px
import { appIconResponse } from "@/lib/appIcon";

export function GET() {
  return appIconResponse(192);
}
