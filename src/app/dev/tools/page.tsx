import { notFound } from "next/navigation";
import DevTools from "./DevTools";

// 개발 서버(npm run dev)에서만 열린다. 배포 환경에서는 404.
export default function DevToolsPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <DevTools />;
}
