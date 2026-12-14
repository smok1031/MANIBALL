// 설정된 주소에서만 연다 (2026-12-14). 운영 앱은 운영 주소에서만, 체험판은 체험판 주소에서만 돈다.
// 메인과 체험판은 서로를 부르지 않는다. 다른 주소에서 이 파일이 열리면 화면을 그리지 않고 멈춘다 (내 컴퓨터 시험 주소만 예외)
import { SITE_BASE } from "./config.js";
export const BASE = import.meta.env.VITE_SITE_BASE || SITE_BASE;
const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
if (!local && (location.origin + location.pathname).indexOf(BASE) !== 0) {
  window.MB_BLOCKED = true;
  document.title = "매니볼";
  document.documentElement.style.display = "";
  if (document.body) document.body.innerHTML = '<p style="margin:0;padding:64px 24px;text-align:center;font:500 16px/1.6 system-ui,sans-serif;color:#121110;background:#FBF7EF;min-height:100vh;box-sizing:border-box">이 주소에서는 매니볼을 열 수 없어요.</p>';
  throw new Error("site-lock");
}
