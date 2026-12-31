// 미리보기 전용: 가짜 자료로 화면을 눌러 보는 틀. 주소창 대신 메모리에 지금 화면을 적고, 밖으로 나가는 것은 없다
import { S, toast } from "./main.js";
import mock from "./mock.js";

const BASE = "/";
let path = BASE, hash = "#/", onMove = () => {};
const set = (url) => { const i = url.indexOf("#"); path = i < 0 ? url : url.slice(0, i) || path; hash = i < 0 ? "#/" : url.slice(i); };
export const loc = {
  get pathname() { return path; }, get hash() { return hash; }, search: "",
  set hash(h) { hash = h; onMove(); },
  set href(u) { set(u); onMove(); },
  replace(u) { path = BASE; set(u); },
};
export function kakao() { toast("미리보기에는 카카오 로그인이 없어요. 위의 운영진 화면을 눌러 주세요"); }
export function photo(blob) {
  const url = URL.createObjectURL(blob), box = document.createElement("div");
  box.className = "pvphoto";
  box.innerHTML = '<button type="button" class="btn y">닫기</button><p>미리보기에서는 내려받을 수 없어 화면으로만 보여드려요</p><img alt="라인업 사진">';
  box.querySelector("img").src = url;
  box.querySelector("button").onclick = () => { URL.revokeObjectURL(url); box.remove(); };
  document.body.appendChild(box);
}
const token = (list, id, k) => (list.find((x) => x.id === id) || {})[k];

const GO = {
  admin: () => { mock.signIn(); S.session = mock.session(); S.d = null; S.teams = []; set(BASE + "#/"); },
  guest: () => { S.link = null; set(BASE + "g/" + token(window.__mbmock.events, "e1", "link_token")); },
  invite: () => { mock.signIn(); S.session = mock.session(); S.inv = null; set(BASE + "j/" + token(window.__mbmock.teams, "t-x", "invite_token")); },
};
export function start(move) {
  onMove = move;
  const bar = document.getElementById("pvbar");
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.go === "reset") { location.reload(); return; }
    GO[b.dataset.go](); bar.querySelectorAll("[data-go]").forEach((x) => x.setAttribute("aria-pressed", x === b)); scrollTo(0, 0); onMove();
  });
  // 앱 안의 링크는 화면만 바꾸고, 밖으로 가는 링크는 열지 않는다
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]"); if (!a) return;
    e.preventDefault();
    const h = a.getAttribute("href");
    if (h.startsWith("#")) { set(BASE + h); scrollTo(0, 0); onMove(); }
    else if (h === BASE) { set(BASE); onMove(); }
    else toast("미리보기에서는 열지 않아요");
  });
  onMove();
}
