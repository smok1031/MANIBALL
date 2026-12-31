import { defineConfig } from "vite";
import { readFileSync, copyFileSync } from "node:fs";
// 화면 보안 정책(CSP): 스크립트는 우리 주소만, 연결은 Supabase와 카카오만
const sbUrl = (readFileSync("src/config.js", "utf8").match(/SUPABASE_URL = "([^"]+)"/) || [])[1] || "";
const CSP = [
  "default-src 'self'", "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  `connect-src 'self' ${sbUrl} https://kauth.kakao.com`,
  "object-src 'none'", "base-uri 'self'", "form-action 'self'",
].join("; ");
// 미리보기(--mode preview): 가짜 자료로만 도는 묶음. 외부 글꼴과 서버 연결이 없다
const BAR = '<div id="pvbar"><p>매니볼 미리보기예요. 모두 가짜 자료이고, 처음부터를 누르면 바꾼 것이 사라져요.</p><div><button type="button" data-go="admin" aria-pressed="true">운영진 화면</button><button type="button" data-go="guest">용병 등록</button><button type="button" data-go="invite">운영진 초대</button><button type="button" data-go="reset">처음부터</button></div></div>';
const previewHtml = (html) => html.replace(/<link rel="preconnect"[^>]*>\n/g, "").replace(/<link href="https:\/\/fonts[^>]*>/, '<link rel="stylesheet" href="./preview.css">')
  .replace("<title>매니볼</title>", '<title>매니볼 미리보기</title>\n<meta name="claude:search" content="축구팀과 풋살팀 운영진 앱 매니볼을 가짜 자료로 눌러 보는 미리보기. 일정, 참석 입력, 선수, 포메이션 자동 배치, 기록, 설정 화면과 용병 등록, 운영진 초대 화면을 위쪽 단추로 연다. 휴대폰 크기 화면이고 실제 서버에는 연결하지 않는다.">')
  .replace(", viewport-fit=cover", "").replace(/ crossorigin/g, "").replace('<div id="app"', BAR + '\n<div id="app"');
export default defineConfig(({ mode }) => mode === "preview" ? {
  base: "./", publicDir: "preview/public",
  build: { outDir: "dist-preview", emptyOutDir: true, target: "es2020", minify: false, modulePreload: false },
  plugins: [{ name: "mb-preview", transformIndexHtml: { order: "post", handler: previewHtml } }],
} : {
  base: "/",
  build: { outDir: "dist", emptyOutDir: true, target: "es2020" },
  plugins: [{
    name: "mb-csp",
    transformIndexHtml: { order: "post", handler: (html) => html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`) },
    // /g/열쇠, /j/열쇠 같은 주소도 같은 화면이 열리게 404.html을 index.html과 똑같이 둔다
    closeBundle() { try { copyFileSync("dist/index.html", "dist/404.html"); } catch (e) { /* 빌드 실패 */ } },
  }],
});
