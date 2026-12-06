// 아이폰 '홈 화면에 추가' 아이콘
import { appIconResponse } from "@/lib/appIcon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return appIconResponse(180);
}
