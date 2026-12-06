// 홈 화면 설치(PWA)용 아이콘 512px
import { appIconResponse } from "@/lib/appIcon";

export function GET() {
  return appIconResponse(512);
}
