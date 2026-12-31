// 매니볼 운영진 앱 (2026-12-30): 운영진만 로그인해서 쓰고, 팀원은 경기 등록 링크로만 들어온다
import "./styles.css";
import * as api from "./api.js";
import { KAKAO_KEY } from "./config.js";
import { POS, QN, formsFor, zonesFor, gkLine, build, fitOf, effMin, JERSEY } from "./lineup.js";
import { V } from "./views.js";

const BASE = "/"; // 매니볼만 쓰는 주소(fcsoccer.github.io)의 맨 앞. 주소가 바뀌면 vite.config.js와 서버의 mb_origin_ok도 함께 바꾼다
// 미리보기(vite build --mode preview): 가짜 자료로만 돌고 주소창, 카카오, 서버를 쓰지 않는다. 실제 사이트 묶음에는 들어가지 않는다
export const PV = import.meta.env.MODE === "preview";
export let loc = location;
export let pv = null;
const app = document.getElementById("app");
export const S = { session: null, teams: [], counts: {}, nextEv: {}, d: null, ui: {}, lu: {}, link: null, inv: null, busy: false };

// ---------- 작은 도구 ----------
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export function toast(msg) {
  const t = document.getElementById("toast"); t.textContent = msg; t.classList.add("on");
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("on"), 2400);
}
const DOW = ["일", "월", "화", "수", "목", "금", "토"];
export function kst(iso) {
  const d = new Date(new Date(iso).getTime() + 9 * 3600000);
  const p = (n) => String(n).padStart(2, "0");
  return { ymd: d.getUTCFullYear() + "-" + p(d.getUTCMonth() + 1) + "-" + p(d.getUTCDate()), date: p(d.getUTCMonth() + 1) + "." + p(d.getUTCDate()), dow: DOW[d.getUTCDay()], hm: p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) };
}
export const toIso = (ymd, hm) => new Date(ymd + "T" + hm + ":00+09:00").toISOString();
// 직접 정한 닫히는 때는 경기 시작 하루 뒤까지 (서버의 mb_link_closes와 같게)
export const lastClose = (e) => new Date(e.starts_at).getTime() + 86400000;
export function closesAt(e) {
  const s = new Date(e.starts_at).getTime();
  if (e.close_mode === "hour") return s - 3600000;
  if (e.close_mode === "eve") return new Date(toIso(kst(new Date(s - 86400000).toISOString()).ymd, "22:00")).getTime();
  if (e.close_mode === "custom" && e.close_at) return Math.min(new Date(e.close_at).getTime(), lastClose(e));
  return s;
}
export const linkOpen = (e) => e.link_open && Date.now() < closesAt(e);
export const evTitle = (e) => (e.kind === "inner" ? "내전" : "매칭" + (e.opponent ? " vs " + e.opponent : ""));
const HOME = PV ? "https://미리보기라-열리지-않는-링크/" : location.origin + BASE;
export const linkUrl = (e) => HOME + "g/" + e.link_token;
export const inviteUrl = (t) => HOME + "j/" + t.invite_token;
export const shortUrl = (u) => u.replace(/^https?:\/\//, "");
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {
    const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (x) { ok = false; } ta.remove(); return ok;
  }
}
export const KO = /^[가-힣]{2,10}$/;
function rand(n = 32) { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (b) => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[b & 63]).join(""); }
export function deviceId() {
  try { let d = localStorage.getItem("mb-dev"); if (!d || !/^[A-Za-z0-9_-]{16,64}$/.test(d)) { d = rand(32); localStorage.setItem("mb-dev", d); } return d; } catch (e) { return rand(32); }
}
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 저장 안 됨 */ } }, del: (k) => { try { localStorage.removeItem(k); } catch (e) { /* 저장 안 됨 */ } } };
async function sha256hex(s) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join(""); }
export function errText(e) {
  const m = String((e && (e.message || e.error_description)) || e || "");
  if (/players_num_active|duplicate key/.test(m)) return "같은 등번호가 이미 있어요";
  if (/JWT|auth|login/i.test(m)) return "로그인이 풀렸어요. 다시 로그인해 주세요";
  if (/Failed to fetch|NetworkError|network|Load failed/i.test(m)) return "인터넷 연결을 확인해 주세요"; // Load failed는 아이폰 사파리
  if (/close past/.test(m)) return "지난 시각으로는 정할 수 없어요";
  if (/close far/.test(m)) return "경기 시작 하루 뒤까지만 정할 수 있어요";
  if (/start far/.test(m)) return "경기 날짜는 2년 안으로 정해 주세요";
  if (/start old/.test(m)) return "경기 날짜는 2000년부터 정할 수 있어요";
  if (/goals over score/.test(m)) return "우리 점수를 먼저 올려 주세요";
  if (/score below goals/.test(m)) return "입력한 골보다 낮출 수 없어요. 골을 먼저 지워 주세요";
  if (/not admin/.test(m)) return "이 팀 운영진만 할 수 있어요";
  return "저장하지 못했어요. 잠시 뒤 다시 해 주세요";
}

// ---------- 주소 ----------
export function route() {
  const path = loc.pathname.startsWith(BASE) ? loc.pathname.slice(BASE.length) : "";
  let m = path.match(/^g\/([A-Za-z0-9]{10,40})\/?$/);
  if (m) return { name: "link", token: m[1] };
  m = path.match(/^j\/([A-Za-z0-9]{10,40})\/?$/);
  if (m) return { name: "invite", token: m[1] };
  const h = (loc.hash || "#/").slice(1).split("/").filter(Boolean);
  if (!h.length) return { name: "teams" };
  if (h[0] === "new") return { name: "newteam" };
  if (h[0] === "t" && h[1]) {
    const tid = h[1];
    if (!h[2]) return { name: "main", tid };
    if (h[2] === "e" && h[3] === "new") return { name: "event", tid, eid: null };
    if (h[2] === "e" && h[3] && h[4] === "edit") return { name: "event", tid, eid: h[3] };
    if (h[2] === "e" && h[3] && h[4] === "lineup") return { name: "lineup", tid, eid: h[3] };
    if (h[2] === "lineup") return { name: "lineup", tid, eid: h[3] || null };
    if (h[2] === "e" && h[3]) return { name: "attend", tid, eid: h[3] };
    if (h[2] === "roster") return { name: "roster", tid };
    if (h[2] === "record" && h[3]) return { name: "recdetail", tid, eid: h[3] };
    if (h[2] === "record") return { name: "record", tid };
    if (h[2] === "settings") return { name: "settings", tid };
  }
  return { name: "teams" };
}
export function go(hash) {
  if (loc.pathname !== BASE) { loc.href = BASE + hash; return; }
  if (loc.hash === hash) render(); else loc.hash = hash;
}

// ---------- 로그인 (카카오) ----------
const KAKAO_REDIRECT = location.origin + BASE;
export async function kakaoStart() {
  if (PV) { pv.kakao(); return; }
  const st = { state: rand(24), nonce: rand(24) };
  sessionStorage.setItem("mb-kakao", JSON.stringify(st));
  sessionStorage.setItem("mb-next", location.pathname + location.hash);
  location.assign("https://kauth.kakao.com/oauth/authorize?" + new URLSearchParams({ client_id: KAKAO_KEY, redirect_uri: KAKAO_REDIRECT, response_type: "code", scope: "openid profile_nickname", state: st.state, nonce: await sha256hex(st.nonce) }));
}
async function kakaoFinish(qs) {
  let st = null; try { st = JSON.parse(sessionStorage.getItem("mb-kakao") || "null"); sessionStorage.removeItem("mb-kakao"); } catch (e) { st = null; }
  if (!st || qs.get("state") !== st.state) throw new Error("state");
  if (qs.get("error")) throw new Error(qs.get("error"));
  const r = await fetch("https://kauth.kakao.com/oauth/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
    body: new URLSearchParams({ grant_type: "authorization_code", client_id: KAKAO_KEY, redirect_uri: KAKAO_REDIRECT, code: qs.get("code") || "" }) });
  const tok = await r.json().catch(() => ({}));
  if (!r.ok || !tok.id_token) throw new Error("token");
  await api.signInWithIdToken({ provider: "kakao", token: tok.id_token, access_token: tok.access_token, nonce: st.nonce });
}
export async function logout() { await api.signOut(); S.session = null; S.teams = []; S.d = null; ls.del("mb-team"); loc.href = BASE; }

// ---------- 데이터 ----------
export async function loadTeams() {
  const uid = S.session.user.id;
  const mine = await api.sel("admins", { user_id: uid });
  const ids = mine.map((a) => a.team_id);
  const teams = ids.length ? await api.sel("teams", { id: ids }) : [];
  S.teams = teams.map((t) => Object.assign(t, { role: (mine.find((a) => a.team_id === t.id) || {}).role })).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  S.counts = {}; S.nextEv = {};
  if (ids.length) {
    const [pl, ev] = await Promise.all([api.sel("players", { team_id: ids }), api.sel("events", { team_id: ids })]);
    pl.filter((p) => !p.removed_at).forEach((p) => { S.counts[p.team_id] = (S.counts[p.team_id] || 0) + 1; });
    ev.filter((e) => new Date(e.starts_at).getTime() > Date.now()).sort((a, b) => a.starts_at.localeCompare(b.starts_at)).forEach((e) => { if (!S.nextEv[e.team_id]) S.nextEv[e.team_id] = e; });
  }
}
export async function loadTeam(tid, force) {
  if (S.d && S.d.team.id === tid && !force) return S.d;
  const team = S.teams.find((t) => t.id === tid);
  if (!team) { S.d = null; return null; }
  const q = { team_id: tid };
  const [players, events, attendance, guests, lineups, goals, requests, blocks, admins, joins] = await Promise.all([
    api.sel("players", q), api.sel("events", q), api.sel("attendance", q), api.sel("guests", q), api.sel("lineups", q), api.sel("goals", q),
    api.sel("player_requests", q), api.sel("link_blocks", q), api.sel("admins", q), api.sel("join_requests", q)]);
  events.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  S.d = { team, players, events, attendance, guests, lineups, goals, requests, blocks, admins, joins };
  ls.set("mb-team", tid);
  return S.d;
}
export const activePlayers = () => S.d.players.filter((p) => !p.removed_at).sort((a, b) => a.num - b.num);
export const att = (eid, pid) => S.d.attendance.find((a) => a.event_id === eid && a.player_id === pid);

// ---------- 그리기 ----------
let rendering = false, again = false;
export async function render() {
  if (rendering) { again = true; return; }
  rendering = true;
  try {
    do { again = false; await draw(); } while (again);
  } finally { rendering = false; }
}
async function draw() {
  const r = route();
  S.route = r;
  if (r.name === "link") { app.innerHTML = await V.link(r); return; }
  if (r.name === "invite") { app.innerHTML = await V.invite(r); return; }
  if (!S.session) { app.innerHTML = V.login(); return; }
  if (r.name === "teams") { await loadTeams(); app.innerHTML = V.teams(); return; }
  if (r.name === "newteam") { app.innerHTML = V.newteam(); return; }
  if (!S.teams.length) await loadTeams();
  const d = await loadTeam(r.tid);
  if (!d) { loc.hash = "#/"; return; }
  const view = V[r.name];
  app.innerHTML = view ? view(r) : V.teams();
  if (V.after && V.after[r.name]) V.after[r.name](r);
}
export function rerender() { render(); }

// ---------- 시작 ----------
// 열리는 주소는 셋뿐: 첫 화면, 경기 등록 링크(/g/열쇠), 운영진 초대 링크(/j/열쇠). 나머지는 앱도 서버도 쓰지 않고 '없는 주소'만 보여준다
function allowedPath() {
  const rest = location.pathname.startsWith(BASE) ? location.pathname.slice(BASE.length) : null;
  if (rest === "index.html") { location.replace(BASE + location.hash); return false; }
  if (rest === "" || (rest !== null && /^(g|j)\/[A-Za-z0-9]{10,40}$/.test(rest))) return true;
  document.title = "없는 주소 | 매니볼";
  app.innerHTML = '<div style="max-width:420px;margin:0 auto;padding:64px 24px;text-align:center"><div class="bh" style="font-size:24px;margin-bottom:8px">없는 주소예요</div><p style="color:#5B5650;margin:0 0 20px">주소가 바뀌었거나 지워졌어요.</p><a class="btn k" href="' + BASE + '" style="display:inline-flex;text-decoration:none">매니볼 첫 화면</a></div>';
  return false;
}
async function boot() {
  if (PV) {
    pv = await import("./preview.js");
    loc = pv.loc;
    await api.init();
    S.session = await api.session();
    pv.start(() => { S.ui = {}; render(); });
    return;
  }
  // 다른 사이트의 틀(iframe) 안에서는 서버에서 아무것도 불러오지 않고 앱을 그리지 않는다 (GitHub Pages는 막는 헤더를 못 보낸다)
  if (window.top !== window.self) { app.innerHTML = '<div class="boot">매니볼은 다른 사이트 안에서 열 수 없어요. 매니볼 주소를 직접 열어 주세요.</div>'; return; }
  if (!allowedPath()) return;
  await api.init();
  const qs = new URLSearchParams(location.search);
  if (qs.get("state") && (qs.get("code") || qs.get("error"))) {
    let next = sessionStorage.getItem("mb-next") || "";
    sessionStorage.removeItem("mb-next");
    if (!/^\/(?!\/)[A-Za-z0-9/#_-]*$/.test(next)) next = BASE; // 다른 사이트로 넘어가는 //주소는 받지 않는다
    try { await kakaoFinish(qs); location.replace(next); } catch (e) { location.replace(BASE + "?login_error=1"); }
    return;
  }
  S.session = await api.session();
  window.addEventListener("hashchange", () => { S.ui = {}; render(); });
  render();
}
boot();
export { api, POS, QN, formsFor, zonesFor, gkLine, build, fitOf, effMin, JERSEY, BASE, app, ls };
