// 화면들 (시안 그대로)
import { install } from "./views2.js";
import { S, esc, toast, kst, toIso, closesAt, linkOpen, evTitle, linkUrl, inviteUrl, shortUrl, copy, KO, deviceId, errText, route, go, kakaoStart, logout, loadTeams, loadTeam, activePlayers, att, render, api, PV, loc, POS, QN, formsFor, zonesFor, gkLine, build, fitOf, JERSEY, BASE, app } from "./main.js";

export const V = { after: {} };
const A = {}; // 누르면 하는 일
const IN = {}; // 입력하면 하는 일
const NET = { net: true }; // 서버에 닿지 못함

// ---------- 공통 조각 ----------
const ICON = {
  back: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#121110" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  chev: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#121110" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  down: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#121110" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  x: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#121110" stroke-width="2.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  plus: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#121110" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#121110" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
  kakao: '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path fill="#000" fill-rule="evenodd" d="M9.00002 0.599976C4.02917 0.599976 0 3.71296 0 7.55229C0 9.94003 1.55847 12.0452 3.93152 13.2969L2.93303 16.9446C2.84481 17.2669 3.21341 17.5238 3.49646 17.337L7.87334 14.4483C8.24268 14.4839 8.61815 14.5047 9.00002 14.5047C13.9706 14.5047 18 11.3917 18 7.55229C18 3.71296 13.9706 0.599976 9.00002 0.599976"/></svg>',
  pin: '<svg width="20" height="20" viewBox="0 0 24 24" fill="#121110" aria-hidden="true"><path d="M15 3l6 6-3 1-4 4 1 5-2 2-4-5-5 5-1-1 5-5-5-4 2-2 5 1 4-4z"/></svg>',
  swap: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#121110" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></svg>',
  block: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#121110" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M3.8 12.2 L12.2 3.8"/></svg>',
};
const LOGO = (size = 44) => `<span role="img" aria-label="매니볼" style="width:${size}px;height:${size}px;border-radius:12px;background:#5B8DEF;border:2px solid #121110;display:inline-flex;align-items:center;justify-content:center;flex:none"><svg width="${Math.round(size * 0.75)}" height="${Math.round(size * 0.75)}" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="22" fill="none" stroke="#121110" stroke-width="5"/><circle cx="23" cy="26" r="3.6" fill="#E46A2E"/><circle cx="23" cy="38" r="3.6" fill="#E46A2E"/><path d="M30 26 H43 M30 38 H41" fill="none" stroke="#121110" stroke-width="5" stroke-linecap="round"/></svg></span>`;
const BRAND = (size = 44) => `<span style="display:inline-flex;align-items:center;gap:8px">${LOGO(size)}<span style="display:flex;flex-direction:column;line-height:1"><b class="bh" style="font-size:${size > 40 ? 24 : 20}px">매니볼</b><span class="bc" style="font-weight:700;font-size:12px;letter-spacing:3px;margin-top:4px">MANIBALL</span></span></span>`;
const TAG = (t) => (t.sport === "futsal" ? "FS" : "FC");
const teamLogo = (t, size = 40) => `<span style="width:${size}px;height:${size}px;flex:none;border:2px solid #121110;border-radius:10px;background:${esc(t.color)};display:flex;align-items:center;justify-content:center;font-family:'Barlow Condensed',sans-serif;font-weight:700;font-size:${Math.round(size * 0.4)}px">${TAG(t)}</span>`;
const back = (href, label) => `<a href="${href}" class="iconbtn" aria-label="${esc(label)}">${ICON.back}</a>`;
const kitSvg = (fill, sw = 1.9, dash = "none") => `<svg viewBox="-2 -2 52 48" aria-hidden="true"><path d="${JERSEY}" fill="${fill}" stroke="#121110" stroke-width="${sw}" stroke-linejoin="round" stroke-dasharray="${dash}"/></svg>`;
const NAV = [["일정", "", "#14BBC2", "cal"], ["선수", "roster", "#69BA7C", "kit"], ["포메이션", "lineup", "#F4A259", "form"], ["기록", "record", "#E48398", "bar"], ["설정", "settings", "#B093E5", "gear"]];
function navIcon(k, fill) {
  const s = 'stroke="#121110" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"';
  if (k === "cal") return `<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" fill="${fill}" ${s}/><path d="M3 10.5 H21" fill="none" ${s}/><path d="M8 3 V7 M16 3 V7" fill="none" ${s}/><rect x="7" y="13.5" width="3" height="3" rx="0.8" fill="#121110"/></svg>`;
  if (k === "kit") return `<svg width="26" height="26" viewBox="-2 -2 52 48" aria-hidden="true"><path d="${JERSEY}" fill="${fill}" stroke="#121110" stroke-width="4" stroke-linejoin="round"/></svg>`;
  if (k === "form") return `<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3" fill="${fill}" ${s}/><path d="M3 12 H21" fill="none" ${s}/><circle cx="12" cy="12" r="2.6" fill="#FFFFFF" ${s}/><circle cx="8" cy="7.5" r="1.7" fill="#121110"/><circle cx="16" cy="7.5" r="1.7" fill="#121110"/><circle cx="12" cy="17.3" r="1.7" fill="#121110"/></svg>`;
  if (k === "bar") return `<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="12" width="4.5" height="8.5" rx="1" fill="${fill}" ${s}/><rect x="9.75" y="5" width="4.5" height="15.5" rx="1" fill="${fill}" ${s}/><rect x="16" y="9" width="4.5" height="11.5" rx="1" fill="${fill}" ${s}/><path d="M2 21 H22" fill="none" ${s}/></svg>`;
  const pts = []; for (let k2 = 0; k2 < 8; k2++) { const c = k2 * Math.PI / 4; [[c - 0.3, 7.4], [c - 0.2, 10.2], [c + 0.2, 10.2], [c + 0.3, 7.4]].forEach(([a, r]) => pts.push((12 + r * Math.cos(a)).toFixed(1) + " " + (12 + r * Math.sin(a)).toFixed(1))); }
  return `<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M${pts.join(" L")} Z" fill="${fill}" ${s}/><circle cx="12" cy="12" r="3.2" fill="#FFFFFF" ${s}/></svg>`;
}
const nav = (cur) => `<nav class="nav" aria-label="아래 메뉴">${NAV.map(([label, path, color, ic], i) => `<a href="#/t/${S.d.team.id}${path ? "/" + path : ""}" ${i === cur ? 'aria-current="page"' : ""} style="background:${i === cur ? color : "#fff"}">${navIcon(ic, i === cur ? "#FFFFFF" : color)}${label}</a>`).join("")}</nav>`;
const posTxt = (p) => p.p1 + (p.p2 ? "/" + p.p2 : "");
function sheet(inner, bottom) { return `<div class="ov${bottom ? " bottom" : ""}"><button type="button" class="ovclose" aria-label="닫기" data-act="closeSheet"></button><div class="dlg" role="dialog">${inner}</div></div>`; }
function confirmBox(title, body, yes, act, data) {
  return sheet(`<div class="dlghd"><b>${esc(title)}</b></div><span style="font-size:14px;line-height:1.55">${esc(body)}</span><div class="grid2"><button type="button" class="btn full" data-act="closeSheet">취소</button><button type="button" class="btn k full" data-act="${act}" ${Object.entries(data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(" ")}>${esc(yes)}</button></div>`);
}
A.closeSheet = () => { S.ui.sheet = null; if (S.lu.cur) S.lu.cur.sheet = null; render(); };

// ---------- 로그인 ----------
V.login = () => {
  const err = /login_error/.test(location.search);
  return `<div class="page pad20 nonav" style="min-height:100dvh;padding-top:24px">
  ${BRAND(44)}
  <div class="card sh" style="border-radius:18px;overflow:hidden;margin-top:8px">
    <div style="padding:24px 24px 18px"><h1 class="bh" style="margin:0;font-size:34px;line-height:1.2">운영진의 편의를 위한 포메이션 자동 배치</h1></div>
    <div aria-hidden="true" style="margin:0 24px;border-top:2px dotted #121110"></div>
    <div style="padding:16px 24px 24px" class="chips">${["라인업", "쿼터 기록", "경기 기록"].map((x) => `<span style="font-size:12px;font-weight:700;border:2px solid #121110;border-radius:8px;padding:4px 8px;background:#EAF2FF;color:#304773">${x}</span>`).join("")}</div>
  </div>
  <ul style="list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:12px">
    ${["참석 인원으로 쿼터별 자동 배치", "골, 도움, 출전 쿼터를 경기마다"].map((x) => `<li style="display:flex;align-items:center;gap:12px;font-size:16px"><span aria-hidden="true" style="flex:none;width:28px;height:28px;border:2px solid #121110;border-radius:8px;background:#fff;display:flex;align-items:center;justify-content:center">${ICON.check}</span>${x}</li>`).join("")}
  </ul>
  <div style="flex:1"></div>
  ${err ? `<div role="alert" class="card" style="display:flex;gap:10px;padding:12px;background:#FFF4EF"><b style="font-size:16px">!</b><span style="display:flex;flex-direction:column;gap:2px"><b style="font-size:14px">로그인하지 못했어요</b><span style="font-size:13px;color:#5B5650">카카오 화면에서 취소했거나 연결이 끊겼어요. 다시 눌러 주세요.</span></span></div>` : ""}
  <button type="button" data-act="kakao" style="width:100%;height:54px;border-radius:12px;background:#FEE500;color:rgba(0,0,0,.85);font:600 16px -apple-system,BlinkMacSystemFont,sans-serif;display:flex;align-items:center;justify-content:center;gap:8px">${ICON.kakao}카카오 로그인</button>
  <span style="font-size:12px;color:#5B5650;text-align:center;line-height:1.6">처음 한 번만 로그인하면 다음부터 바로 들어와요.<br>앱 설치는 필요 없어요.<br>로그인하면 <a href="${BASE}privacy.html" style="text-decoration:underline">개인정보처리방침과 이용약관</a>에 동의하는 것으로 봐요.</span>
</div>`;
};
A.kakao = async (t) => { t.disabled = true; try { await kakaoStart(); } catch (e) { t.disabled = false; toast("카카오 로그인을 시작하지 못했어요"); } };
A.logout = () => logout();

// ---------- 팀 고르기 ----------
function fieldArt(t) {
  return `<span style="position:relative;display:block;height:104px;background:${esc(t.color)};border-bottom:2px solid #121110;overflow:hidden"><svg viewBox="0 0 100 60" preserveAspectRatio="none" style="position:absolute;inset:8px;width:calc(100% - 16px);height:calc(100% - 16px)" aria-hidden="true"><g fill="none" stroke="#121110" stroke-width="1.6" opacity=".85"><rect x="1" y="1" width="98" height="58"/><line x1="50" y1="1" x2="50" y2="59"/><circle cx="50" cy="30" r="9"/><rect x="1" y="17" width="12" height="26"/><rect x="87" y="17" width="12" height="26"/></g></svg><span style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);min-width:58px;height:34px;padding:0 8px;border-radius:4px;background:${esc(t.color)};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:22px">${TAG(t)}</span><span style="position:absolute;right:6px;top:6px;font-size:12px;font-weight:700;border:2px solid #121110;border-radius:6px;padding:0 8px;background:#121110;color:#FBF7EF">운영진</span></span>`;
}
V.teams = () => {
  const cards = S.teams.map((t) => {
    const n = S.nextEv[t.id]; const k = n ? kst(n.starts_at) : null;
    return `<a href="#/t/${t.id}" class="card sh lift" style="display:flex;flex-direction:column;min-height:228px;overflow:hidden">${fieldArt(t)}<span style="padding:10px 12px;display:flex;flex-direction:column;gap:4px"><b style="font-size:17px">${esc(t.name)}</b><span style="font-size:12px;color:#5B5650;border-bottom:2px dotted #121110;padding-bottom:6px">${t.sport === "futsal" ? "풋살팀" : "축구팀"} 선수 ${S.counts[t.id] || 0}명</span><span style="font-size:11px;color:#5B5650">다음 일정</span><b style="font-size:13px">${n ? k.date + " " + k.dow + " " + k.hm + " 경기" : "아직 없어요"}</b></span></a>`;
  }).join("");
  return `<div class="page pad20 nonav">
  <header style="display:flex;align-items:center;justify-content:space-between;height:52px">${BRAND(34)}<button type="button" data-act="logout" style="font-size:14px;text-decoration:underline;min-height:40px">로그아웃</button></header>
  <h1 class="bh" style="margin:0;font-size:26px">어느 팀으로 들어갈까요?</h1>
  <span class="note" style="font-size:13px">${S.teams.length ? "운영진으로 있는 팀이에요. 들어갈 때마다 여기서 골라요." : "아직 운영진으로 있는 팀이 없어요. 새 팀을 만들거나, 운영진 초대 링크로 들어오세요."}</span>
  <div class="grid2" style="gap:12px">${cards}<a href="#/new" class="lift" style="min-height:228px;border:2px dashed #121110;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;font-weight:700;font-size:15px"><span style="width:44px;height:44px;border:2px solid #121110;border-radius:12px;background:#fff;display:flex;align-items:center;justify-content:center">${ICON.plus}</span>새 팀 만들기</a></div>
  <span class="note">다른 팀은 그 팀의 운영진 초대 링크로 들어오면 여기에 더해져요.</span>
</div>`;
};

// ---------- 새 팀 만들기 ----------
const COLORS = ["#7CA4F0", "#69BA7C", "#E48398", "#B093E5", "#FCD01A", "#F08A24", "#14BBC2", "#121110"];
V.newteam = () => {
  const f = (S.ui.nt = S.ui.nt || { name: "", sport: "soccer", color: COLORS[0], me: "" });
  const ok = f.name.trim().length >= 1 && f.name.trim().length <= 20 && KO.test(f.me.trim());
  return `<div class="page pad20 btnbar">
  <header class="hdr">${back("#/", "팀 고르기로")}<h1 class="h1 s26">새 팀 만들기</h1></header>
  <label class="field">팀 이름<input class="inp" data-f="nt.name" value="${esc(f.name)}" maxlength="20" placeholder="예: 노을 FC"></label>
  <div class="field">종목<div class="grid2">${[["soccer", "축구"], ["futsal", "풋살"]].map(([k, l]) => `<button type="button" class="chip" style="height:48px" aria-pressed="${f.sport === k}" data-act="ntSport" data-v="${k}">${l}</button>`).join("")}</div><span class="note">종목은 만든 뒤에 바꿀 수 없어요. 축구는 4쿼터, 풋살은 8쿼터예요.</span></div>
  <div class="field">팀 색<div style="display:flex;gap:8px;flex-wrap:wrap">${COLORS.map((c) => `<button type="button" data-act="ntColor" data-v="${c}" aria-label="색 ${c}" aria-pressed="${f.color === c}" style="width:40px;height:40px;border-radius:10px;border:${f.color === c ? "3px solid #121110;box-shadow:3px 3px 0 #121110" : "2px solid #121110"};background:${c}"></button>`).join("")}</div></div>
  <label class="field">내 이름 (운영진으로 보여요)<input class="inp${f.me && !KO.test(f.me.trim()) ? " bad" : ""}" data-f="nt.me" value="${esc(f.me)}" maxlength="10" placeholder="예: 김민준"><span class="note">한글 2~10자</span></label>
  <div class="botbar"><button type="button" class="btn big full ${ok ? "y" : "off"}" data-act="ntCreate" aria-disabled="${!ok}">팀 만들기</button></div>
</div>`;
};
A.ntSport = (t) => { S.ui.nt.sport = t.dataset.v; render(); };
A.ntColor = (t) => { S.ui.nt.color = t.dataset.v; render(); };
A.ntCreate = async (t) => {
  const f = S.ui.nt; if (!(f.name.trim() && KO.test(f.me.trim()))) { toast(!f.name.trim() ? "팀 이름을 넣어 주세요" : "내 이름은 한글 2~10자로 넣어 주세요"); return; }
  if (S.busy) return; S.busy = true;
  try { const id = await api.rpc("create_team", { p_name: f.name.trim(), p_sport: f.sport, p_color: f.color, p_admin_name: f.me.trim() }); await loadTeams(); S.d = null; go("#/t/" + id); toast("팀을 만들었어요"); }
  catch (e) { toast(/too many/.test(e.message || "") ? "팀은 10개까지 만들 수 있어요" : errText(e)); }
  finally { S.busy = false; }
};

// ---------- 운영진 초대 링크 (/j/열쇠) ----------
// 서버에 닿지 못한 것과 닫힌 링크는 다르게 보여준다
const netFail = () => `<div role="alert" class="card" style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:32px 16px;text-align:center;border-style:dashed;border-radius:16px"><b class="bh" style="font-size:24px">연결하지 못했어요</b><span style="font-size:15px;line-height:1.5;color:#5B5650">인터넷 연결을 확인해 주세요.<br>링크가 닫힌 것은 아니에요.</span><button type="button" class="btn y full" style="height:52px;font-size:16px" data-act="netRetry">다시 시도</button></div>`;
A.netRetry = () => { S.inv = null; S.link = null; render(); };

V.invite = async (r) => {
  if (!S.inv || S.inv.token !== r.token) S.inv = { token: r.token, info: await api.rpc("invite_info", { p_token: r.token }).catch(() => NET), name: "", msg: "" };
  const I = S.inv, info = I.info;
  const head = `<span style="display:inline-flex">${BRAND(34)}</span>`;
  if (info === NET) return `<div class="page pad20 nonav">${head}${netFail()}</div>`;
  if (!info) return `<div class="page pad20 nonav">${head}<div class="card" style="padding:28px 16px;text-align:center;border-style:dashed;margin-top:24px"><b class="bh" style="font-size:24px">열 수 없는 링크예요</b><p class="note" style="font-size:14px">링크가 바뀌었을 수 있어요. 운영진에게 새 링크를 받아 주세요.</p></div></div>`;
  const teamCard = `<div class="card sh" style="border-radius:18px;overflow:hidden"><div style="display:flex;align-items:center;gap:14px;padding:18px">${teamLogo(info, 56)}<span style="display:flex;flex-direction:column;gap:2px"><span style="font-size:12px;font-weight:700">초대장</span><b style="font-size:22px">${esc(info.name)}</b><span style="font-size:13px">${info.sport === "futsal" ? "풋살팀" : "축구팀"} 운영진 ${info.admins}명</span></span></div><div style="border-top:2px dotted #121110;margin:0 18px"></div><div style="padding:14px 18px;font-size:14px;line-height:1.55">카카오로 로그인하고 운영진 신청을 남기면, 기존 운영진이 확인한 뒤 운영진이 돼요.</div></div>`;
  if (!S.session) {
    return `<div class="page pad20 nonav">${head}<h1 class="bh" style="margin:8px 0 0;font-size:30px">팀 초대를 받았어요</h1>${teamCard}
    <ol style="list-style:none;margin:0;padding:0;border-top:2px solid #121110">${[["카카오로 로그인", "비밀번호 없이 바로 들어와요"], ["운영진 신청 남기기", "팀에서 쓰는 이름만 적어요"], ["운영진 승인", "승인되면 바로 일정과 선수 명단을 관리해요"]].map(([a, b], i) => `<li style="display:flex;align-items:center;gap:16px;min-height:62px;border-bottom:2px solid #DDD6C8"><b class="bc" style="flex:none;width:34px;height:34px;border-radius:50%;border:2px solid #121110;background:#fff;display:flex;align-items:center;justify-content:center;font-size:20px">${i + 1}</b><span style="display:flex;flex-direction:column;gap:4px"><b style="font-size:16px">${a}</b><span style="font-size:12px;color:#5B5650">${b}</span></span></li>`).join("")}</ol>
    <div style="flex:1"></div>
    <button type="button" data-act="kakao" style="width:100%;height:54px;border-radius:12px;background:#FEE500;color:rgba(0,0,0,.85);font:600 16px -apple-system,BlinkMacSystemFont,sans-serif;display:flex;align-items:center;justify-content:center;gap:8px">${ICON.kakao}카카오 로그인</button>
    <span class="note" style="text-align:center">처음 한 번만 하면 다음부터 바로 들어와요. <a href="${BASE}privacy.html" style="text-decoration:underline">개인정보처리방침과 이용약관</a></span></div>`;
  }
  if (!I.st || I.refresh) { // 기다리는 화면에서 잠깐 끊긴 것은 전에 받은 상태를 그대로 둔다
    const got = await api.rpc("join_status", { p_token: r.token }).catch(() => NET);
    if (got !== NET || !I.st) I.st = got;
    I.refresh = false;
  }
  const st = I.st;
  if (st === NET) { I.st = null; return `<div class="page pad20 nonav">${head}${netFail()}</div>`; }
  if (st && st.state === "admin") { S.inv = null; await loadTeams(); if (PV) loc.replace("#/t/" + st.team); else history.replaceState(null, "", BASE + "#/t/" + st.team); S.ui = {}; setTimeout(render, 0); return ""; }
  if (st && st.state === "pending") {
    clearTimeout(V._poll); V._poll = setTimeout(() => { if (route().name === "invite" && S.inv) { S.inv.refresh = true; render(); } }, 6000);
    return `<div class="page pad20 nonav">${head}<div class="card sh" style="margin-top:24px;border-radius:18px;padding:28px 20px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px"><span aria-hidden="true" style="width:56px;height:56px;border-radius:50%;border:2px solid #121110;background:#69BA7C;display:flex;align-items:center;justify-content:center"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#121110" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span><b class="bh" style="font-size:24px">운영진 승인을 기다리고 있어요</b><b style="font-size:16px">${esc(info.name)}</b><span style="font-size:14px;line-height:1.6">운영진이 받으면 바로 들어갈 수 있어요. 이 화면은 저절로 새로 고쳐져요.</span><span class="note">거절되거나 신청을 취소하면 남긴 이름도 바로 지워져요.</span><button type="button" class="btn full" style="height:52px;margin-top:6px;background:#FBF7EF" data-act="cancelJoin" data-team="${st.team}">신청 취소</button></div></div>`;
  }
  const bad = I.tried && !KO.test(I.name.trim());
  return `<div class="page pad20 nonav">${head}<div style="display:flex;flex-direction:column;gap:6px"><h1 class="bh" style="margin:4px 0 0;font-size:30px">운영진 신청</h1><span style="font-size:14px;line-height:1.55"><b>${esc(info.name)}</b>에 보내요. 운영진이 받아 주면 운영진으로 들어가요.</span></div>
  <label class="field">이름<input class="inp${bad ? " bad" : ""}" data-f="inv.name" value="${esc(I.name)}" maxlength="10" placeholder="팀에서 쓰는 이름, 예: 김민준" autocomplete="off"><span class="${bad ? "err" : "note"}">${bad ? "한글 2~10자만 넣어요" : "한글로만 넣어요"}</span></label>
  <label class="field"><span>운영진에게 한마디 <span style="font-weight:500;color:#5B5650">(안 써도 돼요)</span></span><textarea class="inp" data-f="inv.msg" maxlength="100" placeholder="예: 수요일 풋살 같이 하는 김민준입니다">${esc(I.msg)}</textarea></label>
  <span class="note">이름은 운영진 신청에 꼭 필요해서 동의 없이 받아요. 받는 정보와 보관 기간은 <a href="${BASE}privacy.html" style="text-decoration:underline">개인정보처리방침</a>에 있어요.</span>
  <button type="button" class="btn big full ${KO.test(I.name.trim()) ? "k" : "off"}" style="${KO.test(I.name.trim()) ? "box-shadow:4px 4px 0 #5B8DEF" : ""}" data-act="sendJoin">운영진 신청 보내기</button></div>`;
};
A.sendJoin = async () => {
  const I = S.inv; I.tried = true;
  if (!KO.test(I.name.trim())) { render(); return; }
  try { await api.rpc("join_team", { p_token: I.token, p_name: I.name.trim(), p_msg: I.msg.trim() }); I.refresh = true; render(); } catch (e) { toast(errText(e)); }
};
A.cancelJoin = async (t) => {
  try { await api.del("join_requests", { team_id: t.dataset.team, user_id: S.session.user.id }); S.inv.name = ""; S.inv.msg = ""; S.inv.tried = false; S.inv.refresh = true; toast("신청을 취소했어요. 남긴 이름도 지웠어요."); render(); } catch (e) { toast(errText(e)); }
};

// ---------- 나머지 화면 (views2.js) ----------
install({ V, A, IN, NET, netFail, ICON, LOGO, BRAND, teamLogo, back, kitSvg, nav, posTxt, sheet, confirmBox, TAG });

// ---------- 누르기, 입력 ----------
const root = document.getElementById("app");
root.addEventListener("click", (e) => {
  const t = e.target.closest("[data-act]");
  if (!t || !root.contains(t)) return;
  if (t.getAttribute("aria-disabled") === "true" && !t.dataset.always) { const why = t.dataset.why; if (why) toast(why); return; }
  const f = A[t.dataset.act];
  if (f) { e.preventDefault(); f(t, e); }
});
function setPath(path, v) {
  const [r, k] = path.split(".");
  const obj = r === "inv" ? S.inv : r === "link" ? S.link : r === "lu" ? S.lu.cur : (S.ui[r] = S.ui[r] || {});
  if (obj) obj[k] = v;
}
root.addEventListener("input", async (e) => {
  const t = e.target.closest("[data-f]");
  if (!t) return;
  let v = t.value;
  if (t.dataset.digits) { v = v.replace(/[^0-9]/g, "").slice(0, 2); if (v !== t.value) t.value = v; }
  setPath(t.dataset.f, v);
  if (IN[t.dataset.f]) { IN[t.dataset.f](t, v); return; }
  if (t.dataset.live === "0") return;
  const key = t.dataset.f, start = t.selectionStart, end = t.selectionEnd;
  await render();
  const n = root.querySelector('[data-f="' + key + '"]');
  if (n) { n.focus(); try { n.setSelectionRange(start, end); } catch (x) { /* 날짜 칸 */ } }
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const c = root.querySelector(".ov .ovclose");
  if (c) { e.preventDefault(); c.click(); }
});
root.addEventListener("change", (e) => {
  const t = e.target.closest("[data-ch]");
  if (t && A[t.dataset.ch]) A[t.dataset.ch](t, e);
});
