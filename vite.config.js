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
export default defineConfig({
  base: "/MANIBALL/",
  build: { outDir: "dist", emptyOutDir: true, target: "es2020" },
  plugins: [{
    name: "mb-csp",
    transformIndexHtml: { order: "post", handler: (html) => html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`) },
    // /MANIBALL/g/열쇠, /MANIBALL/j/열쇠 같은 주소도 같은 화면이 열리게 404.html을 index.html과 똑같이 둔다
    closeBundle() { try { copyFileSync("dist/index.html", "dist/404.html"); } catch (e) { /* 빌드 실패 */ } },
  }],
});
