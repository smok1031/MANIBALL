// 일정, 일정 올리기, 참석 입력, 선수, 기록, 설정, 경기 등록 링크
import { S, esc, toast, kst, toIso, closesAt, lastClose, linkOpen, evTitle, linkUrl, inviteUrl, shortUrl, copy, KO, deviceId, errText, route, go, loadTeams, loadTeam, activePlayers, att, render, api, POS, QN, JERSEY, BASE } from "./main.js";
import { installLineup } from "./views3.js";

export function install(C) {
  const { V, A, IN, NET, netFail, ICON, back, kitSvg, nav, posTxt, sheet, confirmBox, teamLogo } = C;
  const tid = () => S.d.team.id;
  const sport = () => S.d.team.sport;
  const fs = () => sport() === "futsal";
  const isPast = (e) => new Date(e.starts_at).getTime() < Date.now();
  const evById = (id) => S.d.events.find((e) => e.id === id);
  const guestRows = (eid, hold) => S.d.guests.filter((g) => g.event_id === eid && !!g.hold === hold).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  // 확정된 용병만. 같은 이름을 둘 다 받았으면 뒤에 온 사람 이름에 2, 3을 붙여 화면에서만 구분한다 (저장된 이름은 그대로)
  const guestsOf = (eid) => { const seen = {}; return guestRows(eid, false).map((g) => { const n = (seen[g.name] = (seen[g.name] || 0) + 1); return n > 1 ? Object.assign({}, g, { name: g.name + n }) : g; }); };
  const holdsOf = (eid) => guestRows(eid, true); // 같은 이름이라 운영진 확인을 기다리는 등록. 인원, 포메이션, 기록에 넣지 않는다
  const playOf = (eid) => {
    const n = { yes: 0, late: 0, no: 0, none: 0 };
    activePlayers().forEach((p) => { const a = att(eid, p.id); n[a ? a.status : "none"]++; });
    return n;
  };
  const goCount = (eid) => { const n = playOf(eid); return n.yes + (fs() ? 0 : n.late) + guestsOf(eid).length; };

  // ---------- 일정 ----------
  V.main = () => {
    const t = S.d.team;
    const up = S.d.events.filter((e) => new Date(e.starts_at).getTime() > Date.now() - 3 * 3600000);
    const cards = up.map((e, i) => {
      const k = kst(e.starts_at), n = playOf(e.id), entered = n.yes + n.late + n.no;
      const tag = entered === 0 ? "아직 입력 전" : n.none ? "미정 " + n.none + "명" : "입력 끝";
      return `<a href="#/t/${t.id}/e/${e.id}" class="card sh lift" style="display:flex;overflow:hidden;background:${i === 0 ? "#B8E9EB" : "#fff"}">
        <span style="flex:1;min-width:0;padding:14px 16px;display:flex;flex-direction:column;gap:6px"><span style="display:flex;align-items:baseline;gap:8px"><b class="bc" style="font-size:28px;line-height:1">${k.date}</b><span style="font-size:13px;font-weight:700">${k.dow}</span><span class="bc" style="font-size:20px;font-weight:700">${k.hm}</span></span><span style="font-size:14px;font-weight:700">${esc(evTitle(e))}</span><span style="font-size:12px">${esc(e.place)}</span></span>
        <span style="flex:none;width:104px;border-left:2px dashed #121110;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:8px"><span style="font-size:11px;font-weight:700">참석</span><b class="bc" style="font-size:34px;line-height:1">${goCount(e.id)}</b><span style="font-size:11px;font-weight:700;background:${entered && n.none ? "#FFF1A8" : "#fff"};border:2px solid #121110;border-radius:6px;padding:0 6px;white-space:nowrap">${tag}</span></span></a>`;
    }).join("");
    return `<div class="page">
    <header style="display:flex;align-items:center;justify-content:space-between"><a href="#/" style="display:flex;align-items:center;gap:10px">${teamLogo(t)}<b style="font-size:18px">${esc(t.name)}</b>${ICON.down}</a></header>
    <div style="display:flex;align-items:flex-end;justify-content:space-between"><h1 class="h1">일정</h1><a href="#/t/${t.id}/e/new" class="btn y lift" style="box-shadow:4px 4px 0 #121110;font-size:15px">${ICON.plus}일정 올리기</a></div>
    ${cards || `<div class="card empty" style="border-style:dashed">다가오는 일정이 없어요. 일정 올리기를 눌러 경기를 만들어 주세요.</div>`}
    ${nav(0)}</div>`;
  };

  // ---------- 일정 올리기, 고치기 ----------
  V.event = (r) => {
    const e = r.eid ? evById(r.eid) : null;
    if (r.eid && !e) { setTimeout(() => go("#/t/" + tid()), 0); return ""; }
    if (!S.ui.ev || S.ui.ev.eid !== (r.eid || null)) {
      const k = e ? kst(e.starts_at) : kst(new Date(Date.now() + 7 * 86400000).toISOString());
      S.ui.ev = { eid: r.eid || null, kind: e ? e.kind : "match", opp: e ? e.opponent : "", date: k.ymd, time: e ? k.hm : "20:00", place: e ? e.place : "" };
    }
    const f = S.ui.ev, ok = !!(f.date && f.time);
    return `<div class="page pad20 btnbar">
    <header class="hdr">${back(e ? `#/t/${tid()}/e/${e.id}` : `#/t/${tid()}`, e ? "참석 입력으로" : "일정 목록으로")}<h1 class="h1 s26">${e ? "일정 고치기" : "일정 올리기"}</h1></header>
    <span class="lbl">종류</span>
    <div class="grid2">${[["match", "매칭"], ["inner", "내전"]].map(([k, l]) => `<button type="button" class="chip" style="height:48px;border-radius:12px;font-size:15px" aria-pressed="${f.kind === k}" data-act="evKind" data-v="${k}">${l}</button>`).join("")}</div>
    ${f.kind === "match" ? `<label class="field" style="font-size:12px">상대 팀<input class="inp" data-f="ev.opp" data-live="0" value="${esc(f.opp)}" maxlength="30" placeholder="예: 노을 FC"></label>` : ""}
    <div class="when"><label class="field" style="font-size:12px">날짜<input class="inp" type="date" data-f="ev.date" data-live="0" value="${esc(f.date)}"></label><label class="field" style="font-size:12px">시작<input class="inp" type="time" data-f="ev.time" data-live="0" value="${esc(f.time)}"></label></div>
    <label class="field" style="font-size:12px">장소<input class="inp" data-f="ev.place" data-live="0" value="${esc(f.place)}" maxlength="40" placeholder="예: 상암 보조구장"></label>
    ${e ? `<button type="button" class="btn s" style="align-self:flex-start;color:#C2334D" data-act="evAskDel">일정 지우기</button>` : `<span class="note">${fs() ? "풋살은 8쿼터" : "축구는 4쿼터"}로 만들어져요. 올리면 선수 전원이 미정으로 들어가요.</span>`}
    <div class="botbar"><button type="button" class="btn big full ${ok ? "y" : "off"}" data-act="evSave">${e ? "저장" : "올리고 참석 입력하기"}</button></div>
    ${S.ui.sheet === "evdel" ? confirmBox("일정을 지울까요?", "이 경기의 참석, 용병, 라인업, 골 기록이 모두 지워지고 되돌릴 수 없어요.", "지우기", "evDel") : ""}
  </div>`;
  };
  A.evKind = (t) => { S.ui.ev.kind = t.dataset.v; render(); };
  A.evSave = async () => {
    const f = S.ui.ev;
    if (!f.date || !f.time) { toast("날짜와 시간을 넣어 주세요"); return; }
    const row = { kind: f.kind, opponent: f.kind === "match" ? (f.opp || "").trim().slice(0, 30) : "", starts_at: toIso(f.date, f.time), place: (f.place || "").trim().slice(0, 40) };
    if (S.busy) return; S.busy = true;
    try {
      let id = f.eid;
      if (id) { const [u] = await api.upd("events", row, { id }); Object.assign(evById(id), u || row); }
      else { const [n] = await api.ins("events", Object.assign({ team_id: tid() }, row)); S.d.events.push(n); id = n.id; }
      S.d.events.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
      S.ui.ev = null; go(`#/t/${tid()}/e/${id}`); toast(f.eid ? "저장했어요" : "일정을 올렸어요");
    } catch (e) { toast(errText(e)); } finally { S.busy = false; }
  };
  A.evAskDel = () => { S.ui.sheet = "evdel"; render(); };
  A.evDel = async () => {
    const id = S.ui.ev.eid;
    try { await api.del("events", { id }); await loadTeam(tid(), true); S.ui.sheet = null; go("#/t/" + tid()); toast("일정을 지웠어요"); } catch (e) { toast(errText(e)); }
  };

  // ---------- 참석 입력 ----------
  const COL = { yes: "#14BBC2", late: "#FCD01A", no: "#121110" };
  function closeLine(e) {
    const c = kst(new Date(closesAt(e)).toISOString());
    const why = { start: " (경기 시작)", hour: " (경기 1시간 전)", eve: " (경기 전날 밤)", custom: "" }[e.close_mode] || "";
    return c.date + " " + c.hm + why + "에 닫히고 목록에서 빠져요.";
  }
  const iga = (s) => { const c = s.charCodeAt(s.length - 1) - 44032; return s + (c >= 0 && c < 11172 && c % 28 ? "이" : "가"); };
  // 같은 이름 확인 카드 (시안 1 나란히 비교). 이름마다 먼저 온 대기부터 하나씩 묻는다
  function holdCards(eid) {
    const names = [...new Set(holdsOf(eid).map((g) => g.name))];
    return names.map((nm) => {
      const wait = holdsOf(eid).filter((g) => g.name === nm), h = wait[0], olds = guestRows(eid, false).filter((g) => g.name === nm), many = olds.length > 1;
      const late = olds.some((g) => String(g.created_at) > String(h.created_at)); // 대기만 남은 사이 같은 이름이 새로 확정되면 받은 쪽이 나중에 온 것이다
      const [L1, L2, K1, K2] = late ? ["받은 등록", "확인할 등록", "받은 것만", "확인할 것만"] : ["먼저 온 등록", "새로 온 등록", "먼저 것만", "새 것만"];
      const when = (g) => { const k = kst(g.created_at); return k.date + " " + k.hm; };
      const same = (g, list) => { const i = list.findIndex((x) => x.device_hash && x.device_hash === g.device_hash); return i < 0 ? "다른 기기" : many ? i + 1 + "번과 같은 기기" : "같은 기기"; };
      const dev = (g, i) => (!g.device_hash ? "운영진이 넣음" : i === 0 ? "첫 번째 기기" : same(g, olds.slice(0, i)));
      const cell = (fn) => olds.map((g, i) => (many ? i + 1 + ". " : "") + esc(fn(g, i))).join("<br>");
      const row = (label, fn, val) => `<tr><th scope="row">${label}</th>${olds.length ? `<td>${cell(fn)}</td>` : ""}<td>${esc(val)}</td></tr>`;
      const pos = (g) => g.p1 + (g.p2 ? " / " + g.p2 : ""), by = (g) => g.by_name || "안 적음";
      const btn = (act, label, cls = "") => `<button type="button" class="btn full ${cls}" style="height:46px;font-size:14px;padding:0 2px;white-space:nowrap;letter-spacing:-.3px" data-act="${act}" data-id="${h.id}">${label}</button>`;
      return `<section class="card sh dup" aria-label="${esc(nm)} 같은 이름 확인"><div class="duph"><b style="font-size:16px">${olds.length ? esc(iga(nm)) + " 또 등록됐어요" : esc(nm) + " 등록을 확인해 주세요"}</b><span style="font-size:13px;line-height:1.45">${olds.length ? "같은 사람인지 골라 주세요. 고르기 전에는 인원에 안 들어가요." : "먼저 온 같은 이름의 등록은 빠졌어요. 받기 전에는 인원에 안 들어가요."}${wait.length > 1 ? ` 이 이름으로 확인할 등록이 ${wait.length - 1}건 더 있어요.` : ""}</span></div>
        <table><thead><tr><td></td>${olds.length ? `<th scope="col">${L1}</th>` : ""}<th scope="col">${L2}</th></tr></thead><tbody>${row("포지션", pos, pos(h))}${row("데려온 사람", by, by(h))}${row("보낸 때", when, when(h))}${olds.length ? row("보낸 기기", dev, same(h, olds)) : ""}</tbody></table>
        <div class="dupb">${!olds.length ? `<div class="grid2">${btn("dupDrop", "빼기")}${btn("dupBoth", "받기", "y")}</div>`
          : btn("dupBoth", many ? late ? "다른 사람이에요, 이것도 받기" : "다른 사람이에요, 새 것도 받기" : "다른 사람이에요, 둘 다 받기", "y") + (many ? btn("dupDrop", late ? "같은 사람, 확인할 것 빼기" : "같은 사람, 새 것 빼기") : `<div class="grid2">${btn("dupDrop", "같은 사람, " + K1)}${btn("dupSwap", "같은 사람, " + K2)}</div>`)}</div></section>`;
    }).join("");
  }
  // 다른 운영진이 먼저 처리했을 수 있어, 아직 대기인 것만 바꾸고 끝나면 새로 불러온다
  const dupDo = (fn) => async (t) => {
    if (S.busy) return; S.busy = true;
    const h = S.d.guests.find((g) => g.id === t.dataset.id);
    let msg = "";
    try { if (h) msg = await fn(h); } catch (x) { msg = errText(x); }
    try { await loadTeam(tid(), true); } catch (x) { msg = errText(x); } finally { S.busy = false; }
    render(); if (msg) toast(msg);
  };
  const LATE = "다른 운영진이 먼저 처리했어요";
  const take = async (h) => (await api.upd("guests", { hold: false }, { id: h.id, hold: true })).length > 0;
  A.dupBoth = dupDo(async (h) => ((await take(h)) ? "용병으로 받았어요" : LATE));
  A.dupDrop = dupDo(async (h) => ((await api.delRows("guests", { id: h.id, hold: true })).length ? "확인하던 등록을 뺐어요" : LATE));
  A.dupSwap = dupDo(async (h) => { // 새 것을 먼저 받은 다음 먼저 것을 뺀다. 중간에 끊겨도 둘 다 남아 잃는 것이 없다
    const old = guestRows(h.event_id, false).filter((g) => g.name === h.name);
    if (old.length !== 1) return LATE;
    if (!(await take(h))) return LATE;
    await api.del("guests", { id: old[0].id }); return "고른 등록으로 바꿨어요";
  });
  V.attend = (r) => {
    const e = evById(r.eid);
    if (!e) { setTimeout(() => go("#/t/" + tid()), 0); return ""; }
    const k = kst(e.starts_at), n = playOf(e.id), F = fs();
    const U = (S.ui.at = S.ui.at || { filter: "all", gName: "", gPos: "", form: false, copied: false });
    const filters = [["all", activePlayers().length, "전체", "#fff"], ["yes", n.yes, "참석", "#B8E9EB"]].concat(F ? [] : [["late", n.late, "늦참", "#FFF1A8"]]).concat([["no", n.no, "불참", "#D9D3C7"], ["none", n.none, "미정", "#fff"]]);
    const rows = activePlayers().filter((p) => { const a = att(e.id, p.id), s = a ? a.status : "none"; return U.filter === "all" || U.filter === s; }).map((p, i) => {
      const a = att(e.id, p.id), s = a ? a.status : "";
      const opts = F ? [["yes", "참석"], ["no", "불참"]] : [["yes", "참석"], ["late", "늦참"], ["no", "불참"]];
      const seg = `<span style="display:flex;flex:none;border:2px solid #121110;border-radius:10px;overflow:hidden">${opts.map(([v, l], j) => `<button type="button" data-act="setAtt" data-p="${p.id}" data-v="${v}" aria-pressed="${s === v}" style="width:${F ? 60 : 52}px;height:40px;border-left:${j ? "2px solid #121110" : "0"};font-size:13px;font-weight:700;background:${s === v ? COL[v] : "#fff"};color:${s === v && v === "no" ? "#fff" : "#121110"}">${l}</button>`).join("")}</span>`;
      let late = "";
      if (s === "late") {
        const qs = (a.quarters || []).slice().sort();
        late = `<div style="display:flex;align-items:center;gap:10px;padding-left:30px"><span style="flex:none;display:flex;align-items:baseline;gap:4px;font-size:14px;font-weight:700;color:var(--mute)">쿼터 <b class="bc" style="font-size:17px">${qs.length}/4</b></span><div role="group" aria-label="뛸 수 있는 쿼터" style="flex:1;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:2px solid #121110;border-radius:10px;overflow:hidden">${[1, 2, 3, 4].map((q, j) => { const on = qs.includes(q); return `<button type="button" data-act="setQ" data-p="${p.id}" data-q="${q}" aria-pressed="${on}" style="width:100%;height:40px;padding:0;line-height:1;border-left:${j ? "2px solid #121110" : "0"};font-family:'Barlow Condensed',sans-serif;font-size:16px;font-weight:700;color:${on ? "#121110" : "#5B5650"};background:${on ? "#FFF1A8" : "#fff"}">${q}Q</button>`; }).join("")}</div></div>`;
      }
      return `<div style="display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-top:${i ? "2px solid #EFE8DA" : "0"}"><div style="display:flex;align-items:center;gap:8px"><b class="bc" style="flex:none;width:22px;font-size:22px">${p.num}</b><span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><b class="cut" style="font-size:17px;line-height:1.3">${esc(p.name)}</b><span class="bc cut" style="font-size:14px;line-height:1.3;font-weight:600;color:#5B5650">${esc(posTxt(p))}</span></span>${seg}</div>${late}</div>`;
    }).join("");
    const gl = guestsOf(e.id);
    const POSL = POS[sport()];
    const guestForm = U.form ? `<div class="card" style="padding:12px;display:flex;flex-direction:column;gap:10px"><label class="field">용병 이름<input class="inp" data-f="at.gName" data-live="0" value="${esc(U.gName)}" maxlength="20" placeholder="예: 최민혁"></label><div class="field">포지션<div class="chips">${POSL.map((x) => `<button type="button" class="chip" data-act="gPos" data-v="${esc(x)}" aria-pressed="${U.gPos === x}">${esc(x)}</button>`).join("")}</div></div><div class="grid2"><button type="button" class="btn full" data-act="gCancel">취소</button><button type="button" class="btn y full" data-act="gAdd">추가</button></div></div>` : `<button type="button" class="btn full" style="height:48px;border-style:dashed;background:transparent" data-act="gOpen">+ 용병 추가</button>`;
    return `<div class="page nonav">
    <header class="hdr">${back(`#/t/${tid()}`, "일정 목록으로")}<span style="flex:1;min-width:0;display:flex;flex-direction:column"><b style="font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(evTitle(e))}</b><span style="font-size:12px;color:#5B5650">${k.date} ${k.dow} ${k.hm}${e.place ? ", " + esc(e.place) : ""}</span></span><a href="#/t/${tid()}/e/${e.id}/edit" class="btn s">일정 고치기</a></header>
    <h1 class="h1 s26">참석 입력</h1>
    <div role="group" aria-label="보기" style="display:grid;grid-template-columns:repeat(${filters.length},minmax(0,1fr));gap:6px">${filters.map(([kf, c, l, bg]) => `<button type="button" data-act="atFilter" data-v="${kf}" aria-pressed="${U.filter === kf}" style="height:56px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;border:2px ${kf === "none" ? "dashed" : "solid"} #121110;border-radius:10px;background:${bg};${U.filter === kf ? "box-shadow:3px 3px 0 #121110;transform:translate(-1px,-1px);outline:2px solid #121110" : ""}"><b class="bc" style="font-size:22px;line-height:1">${c}</b><span style="font-size:11px;font-weight:700">${l}</span></button>`).join("")}</div>
    <div class="card sh" style="overflow:hidden">${rows || `<div class="empty">${activePlayers().length ? "이 칸에 해당하는 선수가 없어요" : "선수가 없어요. 선수 탭에서 먼저 등록해 주세요."}</div>`}</div>
    <div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px"><b style="font-size:15px">용병</b><span class="note">명단에는 남지 않아요</span></div>
    ${gl.map((g) => `<div class="card" style="display:flex;align-items:center;gap:10px;padding:10px 12px"><span style="font-size:12px;font-weight:700;background:#FCD01A;border:2px solid #121110;border-radius:6px;padding:0 6px">용병</span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><b style="font-size:15px">${esc(g.name)}</b>${g.via_link ? `<span class="note">링크로 들어옴${g.by_name ? ", " + esc(g.by_name) + " 지인" : ""}</span>` : ""}</span><span class="bc" style="font-size:14px;color:#5B5650">${esc(posTxt(g))}</span><button type="button" data-act="gDel" data-id="${g.id}" aria-label="${esc(g.name)} 빼기" style="width:36px;height:36px;border:2px solid #121110;border-radius:10px;background:#fff;display:flex;align-items:center;justify-content:center">${ICON.x}</button></div>`).join("")}
    ${holdCards(e.id)}
    ${guestForm}
  </div>`;
  };
  A.atFilter = (t) => { S.ui.at.filter = t.dataset.v; render(); };
  A.setAtt = async (t) => {
    const e = evById(S.route.eid), pid = t.dataset.p, v = t.dataset.v, cur = att(e.id, pid);
    const prev = cur ? Object.assign({}, cur) : null;
    if (cur && cur.status === v) { // 같은 칸을 다시 누르면 미정으로
      S.d.attendance = S.d.attendance.filter((a) => a !== cur); render();
      try { await api.del("attendance", { event_id: e.id, player_id: pid }); } catch (x) { S.d.attendance.push(prev); render(); toast(errText(x)); }
      return;
    }
    const row = { event_id: e.id, player_id: pid, team_id: tid(), status: v, quarters: v === "late" ? (cur && cur.status === "late" && cur.quarters.length ? cur.quarters : [2, 3, 4]) : [] };
    if (cur) Object.assign(cur, row); else S.d.attendance.push(row);
    render();
    try { await api.ups("attendance", row, "event_id,player_id"); } catch (x) { if (prev) Object.assign(cur, prev); else S.d.attendance = S.d.attendance.filter((a) => a !== row); render(); toast(errText(x)); }
  };
  A.setQ = async (t) => {
    const e = evById(S.route.eid), a = att(e.id, t.dataset.p), q = +t.dataset.q;
    if (!a) return;
    const prev = a.quarters.slice();
    const has = a.quarters.includes(q);
    if (has && a.quarters.length <= 1) { toast("한 쿼터는 남겨 두어야 해요"); return; }
    a.quarters = has ? a.quarters.filter((x) => x !== q) : a.quarters.concat([q]).sort();
    render();
    try { await api.upd("attendance", { quarters: a.quarters }, { event_id: e.id, player_id: a.player_id }); } catch (x) { a.quarters = prev; render(); toast(errText(x)); }
  };
  const evPatch = async (patch, id) => {
    const e = evById(id || S.route.eid), prev = Object.assign({}, e);
    Object.assign(e, patch); render();
    try { await api.upd("events", patch, { id: e.id }); } catch (x) { Object.assign(e, prev); render(); toast(errText(x)); }
  };
  // 경기 등록 링크는 설정 탭에서만. 닫으면 다시 열 수 없음 (서버도 막음)
  A.closeMode = (t) => {
    const e = evById(t.dataset.id), m = t.dataset.v; if (!e || !linkOpen(e)) return;
    const patch = m === "custom" ? { close_mode: m, close_at: e.close_at && new Date(e.close_at).getTime() > Date.now() && new Date(e.close_at).getTime() <= lastClose(e) ? e.close_at : e.starts_at } : { close_mode: m };
    // 바꾸자마자 닫히는 때가 지나 버리면 확인 없이 닫히므로 막는다. 지금 닫으려면 '지금 닫기'
    if (closesAt(Object.assign({}, e, patch)) <= Date.now()) { toast("그 때는 이미 지났어요. 지금 닫으려면 '지금 닫기'를 눌러요"); return; }
    evPatch(patch, e.id);
  };
  A.closeAt = (t) => { const e = evById(t.dataset.id); if (!e || !t.value) return; const [d, h] = t.value.split("T"); const iso = toIso(d, h.slice(0, 5)); if (new Date(iso).getTime() <= Date.now()) { toast("지난 시각으로는 정할 수 없어요. 지금 닫으려면 '지금 닫기'를 눌러요"); render(); return; } if (new Date(iso).getTime() > lastClose(e)) { toast("경기 시작 하루 뒤까지만 정할 수 있어요"); render(); return; } evPatch({ close_at: iso }, e.id); };
  A.linkAsk = (t) => { S.ui.st.ask = t.dataset.id; render(); };
  A.linkAskNo = () => { S.ui.st.ask = null; render(); };
  A.linkClose = (t) => { S.ui.st.ask = null; evPatch({ link_open: false }, t.dataset.id); toast("링크를 닫았어요"); };
  A.gOpen = () => { Object.assign(S.ui.at, { form: true, gName: "", gPos: POS[sport()][0] }); render(); };
  A.gCancel = () => { S.ui.at.form = false; render(); };
  A.gPos = (t) => { S.ui.at.gPos = t.dataset.v; render(); };
  A.gAdd = async () => {
    const U = S.ui.at, nm = (U.gName || "").trim();
    if (!nm) { toast("용병 이름을 넣어 주세요"); return; }
    try { const [g] = await api.ins("guests", { event_id: S.route.eid, team_id: tid(), name: nm.slice(0, 20), p1: U.gPos }); S.d.guests.push(g); U.form = false; render(); } catch (x) { toast(errText(x)); }
  };
  A.gDel = async (t) => {
    const g = S.d.guests.find((x) => x.id === t.dataset.id); if (!g) return;
    S.d.guests = S.d.guests.filter((x) => x !== g); render();
    try { await api.del("guests", { id: g.id }); } catch (x) { S.d.guests.push(g); render(); toast(errText(x)); }
  };

  // ---------- 선수 ----------
  const partCount = () => {
    const past = new Set(S.d.events.filter(isPast).map((e) => e.id)), c = {};
    S.d.attendance.forEach((a) => { if (past.has(a.event_id) && (a.status === "yes" || a.status === "late")) c[a.player_id] = (c[a.player_id] || 0) + 1; });
    return c;
  };
  V.roster = () => {
    const U = (S.ui.ro = S.ui.ro || {}), POSL = POS[sport()], c = partCount();
    const order = {}; POSL.forEach((x, i) => { order[x] = i; });
    const list = activePlayers().slice().sort((a, b) => a.num - b.num);
    const evName = (id) => { const e = evById(id); return e ? kst(e.starts_at).date + " 경기 링크" : "경기 링크"; };
    const sh = U.sheet;
    let sheetHtml = "";
    if (sh) {
      const f = sh.f, taken = f.num !== "" ? activePlayers().find((x) => x.id !== sh.id && x.num === parseInt(f.num, 10)) : null;
      sheetHtml = sheet(`<b class="bh" style="font-size:22px">${sh.req ? "신청 확인하고 넣기" : sh.id ? "선수 고치기" : "선수 추가"}</b>
        <div style="display:flex;gap:10px"><label class="field" style="flex:1;font-size:12px">이름<input class="inp" style="height:44px;font-size:15px" data-f="rf.name" data-live="0" value="${esc(f.name)}" maxlength="20" placeholder="예: 홍길동"></label><label class="field" style="width:84px;font-size:12px">등번호<input class="inp bc" style="height:44px;font-size:18px" data-f="rf.num" data-digits="1" inputmode="numeric" value="${esc(f.num)}" placeholder="00"></label></div>
        ${taken ? `<span role="alert" class="err">${esc(taken.name)} 선수가 ${parseInt(f.num, 10)}번을 쓰고 있어요</span>` : ""}
        <span class="lbl">1선호 포지션</span><div class="chips" role="group" aria-label="1선호 포지션">${POSL.map((x) => `<button type="button" class="chip bc" style="font-size:15px" data-act="rfP1" data-v="${esc(x)}" aria-pressed="${f.p1 === x}">${esc(x)}</button>`).join("")}</div>
        <span class="lbl">2선호 포지션 <span style="font-weight:500;color:#5B5650">(없어도 돼요)</span></span><div class="chips" role="group" aria-label="2선호 포지션">${[""].concat(POSL.filter((x) => x !== f.p1)).map((x) => `<button type="button" class="chip bc" style="font-size:15px" data-act="rfP2" data-v="${esc(x)}" aria-pressed="${(f.p2 || "") === x}">${x ? esc(x) : "없음"}</button>`).join("")}</div>
        <div style="display:flex;gap:8px;margin-top:4px">${sh.id ? `<button type="button" class="btn" style="height:48px;color:#C2334D" data-act="rfDel">명단에서 빼기</button>` : ""}<button type="button" class="btn y" style="flex:1;height:48px;font-size:15px" data-act="rfSave">저장</button></div>`, true);
    }
    return `<div class="page">
    <div style="display:flex;align-items:center;justify-content:space-between"><h1 class="h1">선수</h1><button type="button" class="btn y" data-act="rfNew">+ 선수 추가</button></div>
    <div style="display:flex;align-items:center;gap:8px;font-size:13px"><b style="flex:none;white-space:nowrap">${list.length}명</b><span style="color:#5B5650">참여 횟수는 참석으로 체크된 경기 수예요</span></div>
    <div class="card sh" style="overflow:hidden"><div style="display:flex;align-items:center;gap:10px;padding:8px 12px;background:#121110;color:#FBF7EF;font-size:12px;font-weight:700"><span style="width:26px;text-align:center">번호</span><span style="flex:1">이름, 포지션 (1선호 / 2선호)</span><span>참여 횟수</span></div>
      ${list.map((p) => `<button type="button" data-act="rfEdit" data-id="${p.id}" aria-label="${esc(p.name)} 고치기" style="width:100%;display:flex;align-items:center;gap:10px;padding:10px 12px;border-top:2px solid #EFE8DA;background:#fff;text-align:left"><b class="bc" style="flex:none;width:26px;text-align:center;font-size:20px">${p.num}</b><span style="flex:1;min-width:0;display:flex;flex-direction:column"><b style="font-size:15px">${esc(p.name)}</b><span class="bc" style="font-size:14px;color:#5B5650">${esc(p.p1 + (p.p2 ? " / " + p.p2 : ""))}</span></span><b class="bc" style="font-size:20px">${c[p.id] || 0}번</b>${ICON.chev}</button>`).join("") || `<div class="empty">아직 선수가 없어요. + 선수 추가로 등록해 주세요.</div>`}</div>
    ${nav(1)}${sheetHtml}</div>`;
  };
  const openRf = (o) => { S.ui.ro.sheet = o; S.ui.rf = o.f; render(); };
  A.rfNew = () => openRf({ id: null, req: null, f: { name: "", num: "", p1: POS[sport()][fs() ? 2 : 5], p2: "" } });
  A.rfEdit = (t) => { const p = S.d.players.find((x) => x.id === t.dataset.id); openRf({ id: p.id, req: null, f: { name: p.name, num: String(p.num), p1: p.p1, p2: p.p2 || "" } }); };
  A.reqYes = (t) => { const q = S.d.requests.find((x) => x.id === t.dataset.id); openRf({ id: null, req: q.id, f: { name: q.name, num: String(q.num), p1: q.p1, p2: q.p2 || "" } }); };
  A.reqNo = async (t) => {
    const q = S.d.requests.find((x) => x.id === t.dataset.id); if (!q) return;
    S.d.requests = S.d.requests.filter((x) => x !== q); render();
    try { await api.del("player_requests", { id: q.id }); } catch (x) { S.d.requests.push(q); render(); toast(errText(x)); }
  };
  IN["rf.num"] = () => render().then(() => { const n = document.querySelector('[data-f="rf.num"]'); if (n) { n.focus(); const l = n.value.length; try { n.setSelectionRange(l, l); } catch (x) { /* 없음 */ } } });
  A.rfP1 = (t) => { const f = S.ui.ro.sheet.f; f.p1 = t.dataset.v; if (f.p2 === f.p1) f.p2 = ""; render(); };
  A.rfP2 = (t) => { S.ui.ro.sheet.f.p2 = t.dataset.v; render(); };
  A.rfSave = async () => {
    const sh = S.ui.ro.sheet, f = sh.f, nm = (f.name || "").trim(), num = parseInt(f.num, 10);
    if (!nm) { toast("이름을 넣어 주세요"); return; }
    if (isNaN(num)) { toast("등번호를 넣어 주세요"); return; }
    if (activePlayers().some((x) => x.id !== sh.id && x.num === num)) { toast("같은 등번호가 이미 있어요"); return; }
    if (S.busy) return; S.busy = true;
    const row = { name: nm.slice(0, 20), num, p1: f.p1, p2: f.p2 || "" };
    try {
      if (sh.id) { const [u] = await api.upd("players", row, { id: sh.id }); Object.assign(S.d.players.find((x) => x.id === sh.id), u || row); }
      else { const [n] = await api.ins("players", Object.assign({ team_id: tid() }, row)); S.d.players.push(n); }
      if (sh.req) { await api.del("player_requests", { id: sh.req }); S.d.requests = S.d.requests.filter((x) => x.id !== sh.req); }
      S.ui.ro.sheet = null; render(); toast(sh.id ? "저장했어요" : "명단에 넣었어요");
    } catch (x) { toast(errText(x)); } finally { S.busy = false; }
  };
  A.rfDel = async () => {
    const sh = S.ui.ro.sheet, p = S.d.players.find((x) => x.id === sh.id);
    try { const at = new Date().toISOString(); await api.upd("players", { removed_at: at }, { id: p.id }); p.removed_at = at; S.ui.ro.sheet = null; render(); toast(p.name + " 선수를 명단에서 뺐어요"); } catch (x) { toast(errText(x)); }
  };

  // ---------- 기록 ----------
  const nameOf = (key) => { const p = S.d.players.find((x) => x.id === key); if (p) return p.name; const g0 = S.d.guests.find((x) => x.id === key), g = g0 && (guestsOf(g0.event_id).find((x) => x.id === key) || g0); return g ? g.name + " (용병)" : ""; };
  const goalsOf = (eid) => S.d.goals.filter((g) => g.event_id === eid).sort((a, b) => a.quarter - b.quarter || String(a.created_at).localeCompare(String(b.created_at)));
  V.record = () => {
    const U = (S.ui.rc = S.ui.rc || { view: "m" });
    const past = S.d.events.filter(isPast).slice().reverse();
    let body;
    if (U.view === "m") {
      body = past.map((e) => { const k = kst(e.starts_at), res = e.score_us > e.score_them ? "#B8E9EB" : e.score_us < e.score_them ? "#F7C6CF" : "#FFF1A8";
        return `<a href="#/t/${tid()}/record/${e.id}" class="card sh lift" style="display:flex;align-items:center;gap:12px;padding:12px 14px;box-shadow:3px 3px 0 #121110"><span style="display:flex;flex-direction:column;align-items:flex-start"><b class="bc" style="font-size:24px;line-height:1">${k.date}</b><span style="font-size:11px">${k.dow}</span></span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><b style="font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(evTitle(e))}</b><span class="note">${esc(e.place ? e.place + ", " : "")}골 ${goalsOf(e.id).length}개 입력</span></span><b class="bc" style="font-size:24px;padding:0 8px;border:2px solid #121110;border-radius:8px;background:${res}">${e.score_us} : ${e.score_them}</b></a>`; }).join("") || `<div class="card empty" style="border-style:dashed">지난 경기가 아직 없어요</div>`;
    } else {
      const c = partCount(), g = {}, a = {};
      S.d.goals.forEach((x) => { g[x.scorer] = (g[x.scorer] || 0) + 1; if (x.assist) a[x.assist] = (a[x.assist] || 0) + 1; });
      const rows = activePlayers().map((p) => ({ p, g: g[p.id] || 0, a: a[p.id] || 0, n: c[p.id] || 0 })).sort((x, y) => (y.g - x.g) || (y.a - x.a) || (y.n - x.n));
      body = `<div class="card sh" style="overflow:hidden"><div style="display:flex;align-items:center;gap:8px;padding:8px 12px;background:#121110;color:#FBF7EF;font-size:12px;font-weight:700"><span style="flex:1">선수</span><span style="width:40px;text-align:center">골</span><span style="width:40px;text-align:center">도움</span><span style="width:52px;text-align:right">참여</span></div>${rows.map((r2, i) => `<div style="display:flex;align-items:center;gap:8px;padding:10px 12px;border-top:${i ? "2px solid #EFE8DA" : "0"}"><span style="flex:1;font-size:14px;font-weight:700">${esc(r2.p.name)}</span><b class="bc" style="width:40px;text-align:center;font-size:18px">${r2.g}</b><b class="bc" style="width:40px;text-align:center;font-size:18px">${r2.a}</b><b class="bc" style="width:52px;text-align:right;font-size:18px">${r2.n}번</b></div>`).join("") || `<div class="empty">선수가 없어요</div>`}</div><span class="note">용병 기록은 그 경기에만 남고 선수 누적에는 더하지 않아요</span>`;
    }
    return `<div class="page"><h1 class="h1">기록</h1>
    <div role="tablist" aria-label="기록 보기" class="card" style="display:grid;grid-template-columns:1fr 1fr;overflow:hidden">${[["m", "경기별"], ["t", "선수 누적"]].map(([k, l], i) => `<button type="button" role="tab" aria-selected="${U.view === k}" data-act="rcView" data-v="${k}" style="height:44px;font-size:14px;font-weight:700;background:${U.view === k ? "#E48398" : "#fff"};${i ? "border-left:2px solid #121110" : ""}">${l}</button>`).join("")}</div>
    ${body}${nav(3)}</div>`;
  };
  A.rcView = (t) => { S.ui.rc.view = t.dataset.v; render(); };
  const attendedKeys = (e) => {
    const ps = activePlayers().filter((p) => { const a = att(e.id, p.id); return a && (a.status === "yes" || a.status === "late"); });
    const list = (ps.length ? ps : activePlayers()).map((p) => [p.id, p.name]);
    return list.concat(guestsOf(e.id).map((g) => [g.id, g.name + " (용병)"]));
  };
  V.recdetail = (r) => {
    const e = evById(r.eid);
    if (!e) { setTimeout(() => go(`#/t/${tid()}/record`), 0); return ""; }
    const k = kst(e.starts_at), gl = goalsOf(e.id), full = gl.length >= e.score_us, Q = QN(sport());
    const who = attendedKeys(e);
    const U = (S.ui.rd = S.ui.rd && S.ui.rd.eid === e.id ? S.ui.rd : { eid: e.id, q: "1", s: who[0] ? who[0][0] : "", a: "" });
    if (!who.some((w) => w[0] === U.s) && who[0]) U.s = who[0][0];
    const lu = S.d.lineups.find((l) => l.event_id === e.id);
    let table = `<div class="empty">저장한 라인업이 없어요. 라인업 화면에서 이 라인업 저장을 누르면 여기에 남아요.</div>`;
    if (lu && lu.data && Array.isArray(lu.data.plan)) {
      const rec = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {}), plan = lu.data.plan.map(rec), keys = []; // 저장된 값은 모양부터 확인한다
      plan.forEach((a2) => Object.values(a2).forEach((id) => { if (!keys.includes(String(id))) keys.push(String(id)); }));
      const ppl = (Array.isArray(lu.data.people) ? lu.data.people.map(rec) : []).filter((p) => keys.includes(String(p.id)));
      table = ppl.map((p, i) => { const cells = plan.map((a2) => Object.values(a2).map(String).includes(String(p.id))); return `<div style="display:flex;align-items:center;gap:10px;padding:8px 12px;border-top:${i ? "2px solid #EFE8DA" : "0"}"><span style="flex:1;min-width:0;font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.name)}${p.guest ? " (용병)" : ""}</span><span style="display:flex;gap:3px">${cells.map((on) => `<span style="width:${Q > 4 ? 12 : 18}px;height:14px;border-radius:3px;border:2px solid #121110;background:${on ? "#121110" : "#fff"}"></span>`).join("")}</span><b class="bc" style="width:22px;text-align:right;font-size:18px">${cells.filter(Boolean).length}</b></div>`; }).join("");
    }
    const sides = [["우리", "score_us"], [e.kind === "match" ? "상대" : "조끼 팀", "score_them"]];
    return `<div class="page">
    <header class="hdr">${back(`#/t/${tid()}/record`, "기록 목록으로")}<span style="flex:1;min-width:0;display:flex;flex-direction:column"><b style="font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(evTitle(e))}</b><span class="note">${k.date} ${k.dow}${e.place ? ", " + esc(e.place) : ""}</span></span></header>
    <div class="card sh score">${sides.map(([l, key], i) => `${i ? '<b class="bc" style="position:relative;top:9px;font-size:30px">:</b>' : ""}<span style="display:flex;flex-direction:column;align-items:center;gap:6px"><span style="font-size:12px;font-weight:700">${l}</span><span style="display:flex;align-items:center;gap:4px"><button type="button" data-act="score" data-k="${key}" data-d="-1" aria-label="${l} 1점 빼기" style="width:40px;height:44px;border:2px solid #121110;border-radius:10px;background:#fff;font-size:18px;font-weight:700">-</button><b class="bc" style="min-width:30px;text-align:center;font-size:36px">${e[key]}</b><button type="button" data-act="score" data-k="${key}" data-d="1" aria-label="${l} 1점 더하기" style="width:40px;height:44px;border:2px solid #121110;border-radius:10px;background:#fff;font-size:18px;font-weight:700">+</button></span></span>`).join("")}</div>
    <div style="display:flex;align-items:baseline;justify-content:space-between"><b style="font-size:15px">골, 도움</b><span class="note">우리 점수 ${e.score_us}점 중 ${gl.length}개 입력</span></div>
    <div class="card" style="overflow:hidden">${gl.map((g, i) => `<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-top:${i ? "2px solid #EFE8DA" : "0"}"><b class="bc" style="width:30px;font-size:18px">${g.quarter}Q</b><span style="flex:1;font-size:14px"><b>${esc(nameOf(g.scorer) || "지운 선수")}</b>${g.assist ? ", 도움 " + esc(nameOf(g.assist) || "지운 선수") : ""}</span><button type="button" data-act="goalDel" data-id="${g.id}" aria-label="${esc(nameOf(g.scorer))} 골 지우기" style="width:40px;height:40px;border:2px solid #121110;border-radius:8px;background:#fff;display:flex;align-items:center;justify-content:center">${ICON.x}</button></div>`).join("") || `<p style="margin:0;padding:14px;font-size:13px;color:#5B5650;text-align:center">아직 입력한 골이 없어요</p>`}</div>
    <div style="display:flex;flex-direction:column;gap:8px;padding:12px;border:2px dashed #121110;border-radius:12px;background:#fff">
      <div style="display:flex;gap:8px"><label class="field" style="width:70px;font-size:12px">쿼터<select class="inp" style="height:40px;font-size:14px;padding:0 6px" data-ch="rdSel" data-k="q">${Array.from({ length: Q }, (_, i) => `<option value="${i + 1}" ${String(i + 1) === U.q ? "selected" : ""}>${i + 1}Q</option>`).join("")}</select></label>
      <label class="field" style="flex:1;min-width:0;font-size:12px">골<select class="inp" style="height:40px;font-size:14px;padding:0 6px" data-ch="rdSel" data-k="s">${who.map(([v, t2]) => `<option value="${v}" ${v === U.s ? "selected" : ""}>${esc(t2)}</option>`).join("")}</select></label>
      <label class="field" style="flex:1;min-width:0;font-size:12px">도움<select class="inp" style="height:40px;font-size:14px;padding:0 6px" data-ch="rdSel" data-k="a"><option value="">없음</option>${who.map(([v, t2]) => `<option value="${v}" ${v === U.a ? "selected" : ""}>${esc(t2)}</option>`).join("")}</select></label></div>
      <button type="button" class="btn full ${full ? "off" : "y"}" style="height:40px;box-shadow:none" data-act="goalAdd" aria-disabled="${full}" data-why="우리 점수를 먼저 올려 주세요">${full ? "우리 점수만큼 다 넣었어요" : "+ 골 넣기"}</button>
    </div>
    <b style="font-size:15px">출전 쿼터 (저장한 라인업 기준)</b>
    <div class="card" style="overflow:hidden">${table}</div>
    ${nav(3)}</div>`;
  };
  A.rdSel = (t) => { S.ui.rd[t.dataset.k] = t.value; };
  let scoreQ = Promise.resolve(); // 점수를 차례대로 저장한다. 골은 앞의 점수 저장이 끝난 뒤에 보낸다 (서버가 점수보다 많은 골을 막음)
  A.score = async (t) => {
    const e = evById(S.route.eid), k = t.dataset.k, d = +t.dataset.d;
    const min = k === "score_us" ? goalsOf(e.id).length : 0;
    const v = Math.max(min, Math.min(99, e[k] + d));
    if (v === e[k]) { if (d < 0 && k === "score_us" && e[k] > 0) toast("입력한 골보다 낮출 수 없어요. 골을 먼저 지워 주세요"); return; }
    const prev = e[k]; e[k] = v; render();
    scoreQ = scoreQ.then(() => api.upd("events", { [k]: v }, { id: e.id })).catch((x) => { if (e[k] === v) e[k] = prev; render(); toast(errText(x)); });
    await scoreQ;
  };
  A.goalAdd = async () => {
    const e = evById(S.route.eid), U = S.ui.rd;
    if (goalsOf(e.id).length >= e.score_us) { toast("우리 점수를 먼저 올려 주세요"); return; }
    if (!U.s) { toast("골 넣은 사람을 골라 주세요"); return; }
    await scoreQ;
    if (goalsOf(e.id).length >= e.score_us) { render(); return; }
    try { const [g] = await api.ins("goals", { event_id: e.id, team_id: tid(), quarter: +U.q, scorer: U.s, assist: U.a === U.s ? "" : U.a || "" }); S.d.goals.push(g); render(); } catch (x) { toast(errText(x)); }
  };
  A.goalDel = async (t) => {
    const g = S.d.goals.find((x) => x.id === t.dataset.id); if (!g) return;
    S.d.goals = S.d.goals.filter((x) => x !== g); render();
    try { await api.del("goals", { id: g.id }); } catch (x) { S.d.goals.push(g); render(); toast(errText(x)); }
  };

  // ---------- 설정 ----------
  V.settings = () => {
    const t = S.d.team, U = (S.ui.st = S.ui.st || {}), me = S.session.user.id;
    const open = S.d.events.filter((e) => linkOpen(e)).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    const admins = S.d.admins.slice().sort((a, b) => (a.role === "owner" ? -1 : 0) - (b.role === "owner" ? -1 : 0) || String(a.created_at).localeCompare(String(b.created_at)));
    const eu = U.edit;
    const editSheet = eu ? sheet(`<b class="bh" style="font-size:22px">팀 고치기</b><label class="field">팀 이름<input class="inp" data-f="te.name" data-live="0" value="${esc(eu.name)}" maxlength="20"></label><div class="field">팀 색<div style="display:flex;gap:8px;flex-wrap:wrap">${["#7CA4F0", "#69BA7C", "#E48398", "#B093E5", "#FCD01A", "#F08A24", "#14BBC2", "#121110"].map((c) => `<button type="button" data-act="teColor" data-v="${c}" aria-label="색 ${c}" aria-pressed="${eu.color === c}" style="width:40px;height:40px;border-radius:10px;border:${eu.color === c ? "3px solid #121110;box-shadow:3px 3px 0 #121110" : "2px solid #121110"};background:${c}"></button>`).join("")}</div></div><span class="note">종목(${t.sport === "futsal" ? "풋살" : "축구"})은 바꿀 수 없어요.</span><button type="button" class="btn y full" style="height:48px" data-act="teSave">저장</button>`, true) : "";
    const kick = U.kick ? confirmBox("운영진에서 내보낼까요?", (S.d.admins.find((a) => a.user_id === U.kick) || {}).name + "님은 이 팀 화면에 더 들어올 수 없어요. 다시 들어오려면 초대 링크로 신청해야 해요.", "내보내기", "adKick") : "";
    return `<div class="page"><h1 class="h1">설정</h1>
    <div class="card sh" style="display:flex;align-items:center;gap:12px;padding:14px">${teamLogo(t, 56)}<span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><b style="font-size:18px">${esc(t.name)}</b><span style="font-size:12px">${t.sport === "futsal" ? "풋살, 8쿼터" : "축구, 4쿼터 (늦참 받음)"}</span></span><button type="button" class="btn s" data-act="teOpen">고치기</button></div>
    <b style="font-size:15px;margin-top:4px">최소 쿼터 보장</b>
    <div class="card" style="display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:14px"><span style="font-size:13px;line-height:1.5">참석한 사람은 적어도 이만큼은 뛰게 자동 배치해요. 용병도 같아요.</span>
      <div role="group" aria-label="최소 쿼터" class="grid4">${Array.from({ length: QN(t.sport) }, (_, k) => k).map((k) => { const on = (t.min_q || 0) === k; return `<button type="button" data-act="minQ" data-v="${k}" aria-pressed="${on}" style="height:36px;border:2px solid #121110;border-radius:10px;font-size:13px;font-weight:700;background:${on ? "#121110" : "#fff"};color:${on ? "#fff" : "#121110"}">${k ? k + "쿼터" : "끔"}</button>`; }).join("")}</div>
      <span class="note" style="line-height:1.5">${t.min_q ? "늦참은 고른 쿼터 수까지만 보장해요. 참석이 많아 다 못 맞추면 포메이션 탭에 알려 줘요." : "꺼 두면 출전 쿼터가 고르게 되도록만 배치해요."}</span></div>
    <b style="font-size:15px;margin-top:4px">운영진 초대 링크</b>
    <div class="card" style="display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:14px"><span style="font-size:13px;line-height:1.5">링크로 들어온 사람은 승인하면 운영진이 돼요. 선수는 선수 탭에서 직접 넣어요.</span><div style="display:flex;gap:8px"><span class="url" style="height:44px;font-size:16px">${esc(shortUrl(inviteUrl(t)))}</span><button type="button" class="btn y" style="width:76px" data-act="invCopy">${U.copied === "inv" ? "복사됨" : "복사"}</button></div>
      ${U.renew ? `<div role="alertdialog" aria-label="새 초대 링크 만들기 확인" style="display:flex;flex-direction:column;gap:8px;padding:10px;border:2px solid #121110;border-radius:10px;background:#FBE3E6"><b style="font-size:13px;line-height:1.45">새 링크를 만들면 지금 링크는 바로 못 쓰게 돼요. 만들까요?</b><span style="font-size:13px;line-height:1.45">예전 링크로 이미 들어온 신청${S.d.joins.length ? " " + S.d.joins.length + "명" : ""}은 지워지지 않고 승인 대기에 남아요. 모르는 사람이면 거절해 주세요.</span><div class="grid2"><button type="button" class="btn full" style="height:40px" data-act="invRenewNo">취소</button><button type="button" class="btn k full" style="height:40px" data-act="invRenew">만들기</button></div></div>` : `<button type="button" class="btn s" style="align-self:flex-start;border-style:dashed" data-act="invRenewAsk">새 링크 만들기</button>`}</div>
    <b style="font-size:15px;margin-top:4px">경기 등록 링크 (용병)</b>
    <div class="card" style="display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:14px">
      ${S.d.blocks.length || t.link_wiped ? `<div role="status" style="display:flex;gap:10px;align-items:center;padding:10px;border:2px dashed #121110;border-radius:10px;background:#FBE3E6"><span aria-hidden="true" style="flex:none;width:28px;height:28px;box-sizing:border-box;border:2px solid #121110;border-radius:8px;background:#E48398;display:flex;align-items:center;justify-content:center"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#121110" stroke-width="2.2" stroke-linecap="round"><circle cx="8" cy="8" r="6"/><path d="M3.8 12.2 L12.2 3.8"/></svg></span><b style="font-size:14px;line-height:1.5">${[S.d.blocks.length ? `장난으로 차단된 기기 ${S.d.blocks.length}개` : "", t.link_wiped ? `차단으로 지워진 등록 ${t.link_wiped}건` : ""].filter(Boolean).join("<br>")}</b></div>` : ""}
      ${open.map((e, i) => { const k = kst(e.starts_at), cm = e.close_mode, ask = U.ask === e.id;
        return `<div style="display:flex;flex-direction:column;gap:8px;${i || S.d.blocks.length || t.link_wiped ? "padding-top:10px;border-top:2px solid #EFE8DA" : ""}"><div style="display:flex;align-items:center;gap:8px"><b class="bc" style="font-size:17px;white-space:nowrap">${k.date} ${k.dow}</b><span style="flex:1;min-width:0;font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(evTitle(e))}</span><span style="flex:none;font-size:12px;font-weight:700;border:2px solid #121110;border-radius:6px;padding:0 6px;background:#B8E9EB">받는 중</span></div>
        <div style="display:flex;gap:8px"><span class="url">${esc(shortUrl(linkUrl(e)))}</span><button type="button" class="btn s" style="width:72px;height:40px;background:${U.copied === e.id ? "#B8E9EB" : "#FCD01A"}" data-act="evCopy" data-id="${e.id}">${U.copied === e.id ? "복사됨" : "복사"}</button></div>
        <span style="font-size:13px;font-weight:700">링크 닫히는 때</span>
        <div role="group" aria-label="${esc(evTitle(e))} 링크 닫히는 때" class="grid4">${[["start", "경기 시작"], ["hour", "1시간 전"], ["eve", "전날 밤"], ["custom", "직접"]].map(([v, l]) => `<button type="button" data-act="closeMode" data-id="${e.id}" data-v="${v}" aria-pressed="${cm === v}" style="height:36px;border:2px solid #121110;border-radius:10px;font-size:13px;font-weight:700;background:${cm === v ? "#121110" : "#fff"};color:${cm === v ? "#fff" : "#121110"}">${l}</button>`).join("")}</div>
        ${cm === "custom" ? `<input class="inp" style="height:40px;font-size:14px" type="datetime-local" data-ch="closeAt" data-id="${e.id}" aria-label="닫히는 날짜와 시간" value="${kst(closesAt(e)).ymd + "T" + kst(closesAt(e)).hm}" max="${kst(lastClose(e)).ymd + "T" + kst(lastClose(e)).hm}">` : ""}
        <span class="note">${esc(closeLine(e))}</span>
        ${ask ? `<div role="alertdialog" aria-label="링크 닫기 확인" style="display:flex;flex-direction:column;gap:8px;padding:10px;border:2px solid #121110;border-radius:10px;background:#FBE3E6"><b style="font-size:13px;line-height:1.45">닫으면 목록에서 빠지고 다시 열 수 없어요. 닫을까요?</b><div class="grid2"><button type="button" class="btn full" style="height:40px" data-act="linkAskNo">취소</button><button type="button" class="btn k full" style="height:40px" data-act="linkClose" data-id="${e.id}">닫기</button></div></div>` : `<button type="button" class="btn s" style="align-self:flex-start;border-style:dashed" data-act="linkAsk" data-id="${e.id}">지금 닫기</button>`}
        </div>`; }).join("") || `<span style="padding:12px;border:2px dashed #121110;border-radius:10px;font-size:13px;color:#5B5650;text-align:center">받는 중인 경기 링크가 없어요. 일정을 올리면 경기마다 링크가 생겨요.</span>`}
    </div>
    ${S.d.joins.length ? `<b style="font-size:15px;margin-top:4px">승인 대기 ${S.d.joins.length}명</b>${S.d.joins.map((j) => `<div class="card" style="display:flex;align-items:center;gap:10px;padding:12px;background:#FFF1A8"><span style="flex:1;min-width:0;display:flex;flex-direction:column"><b style="font-size:15px">${esc(j.name)}</b><span class="note">${kst(j.created_at).date} 링크로 들어옴${j.message ? ", " + esc(j.message) : ""}</span></span><button type="button" class="btn s" data-act="jNo" data-u="${j.user_id}">거절</button><button type="button" class="btn s k" data-act="jYes" data-u="${j.user_id}">승인</button></div>`).join("")}` : ""}
    <b style="font-size:15px;margin-top:4px">운영진 ${admins.length}명</b>
    <div class="card" style="overflow:hidden">${admins.map((a, i) => `<div style="display:flex;align-items:center;gap:8px;padding:12px;border-top:${i ? "2px solid #EFE8DA" : "0"}"><b style="font-size:15px">${esc(a.name)}</b><span style="font-size:11px;font-weight:700;border:2px solid #121110;border-radius:6px;padding:0 6px;background:${a.role === "owner" ? "#B093E5" : "#fff"}">${a.role === "owner" ? "대표" : "운영진"}</span>${a.user_id === me ? '<span class="note">나</span>' : ""}<span style="flex:1"></span>${a.role !== "owner" && a.user_id !== me ? `<button type="button" class="btn s" data-act="adAsk" data-u="${a.user_id}">내보내기</button>` : ""}</div>`).join("")}</div>
    <div class="card" style="overflow:hidden"><a href="#/" style="display:flex;align-items:center;padding:14px;font-size:15px;font-weight:700"><span style="flex:1">다른 팀으로 바꾸기</span>${ICON.chev}</a><button type="button" data-act="logout" style="width:100%;text-align:left;padding:14px;border-top:2px solid #EFE8DA;font-size:15px;font-weight:700">로그아웃</button></div>
    ${nav(4)}${editSheet}${kick}</div>`;
  };
  A.minQ = async (t) => {
    const team = S.d.team, v = parseInt(t.dataset.v, 10) || null, prev = team.min_q || null;
    if (v === prev) return;
    team.min_q = v; render();
    try { await api.upd("teams", { min_q: v }, { id: team.id }); toast(v ? "최소 " + v + "쿼터를 보장해요" : "최소 쿼터 보장을 껐어요"); } catch (x) { team.min_q = prev; render(); toast(errText(x)); }
  };
  A.teOpen = () => { S.ui.st.edit = { name: S.d.team.name, color: S.d.team.color }; S.ui.te = S.ui.st.edit; render(); };
  A.teColor = (t) => { S.ui.st.edit.color = t.dataset.v; render(); };
  A.teSave = async () => {
    const eu = S.ui.st.edit, nm = (S.ui.te.name || "").trim();
    if (!nm) { toast("팀 이름을 넣어 주세요"); return; }
    try { await api.upd("teams", { name: nm.slice(0, 20), color: eu.color }, { id: tid() }); Object.assign(S.d.team, { name: nm.slice(0, 20), color: eu.color }); S.ui.st.edit = null; render(); toast("저장했어요"); } catch (x) { toast(errText(x)); }
  };
  A.invRenewAsk = () => { S.ui.st.renew = true; render(); };
  A.invRenewNo = () => { S.ui.st.renew = false; render(); };
  A.invRenew = async () => {
    if (S.busy) return; S.busy = true;
    try { S.d.team.invite_token = await api.rpc("renew_invite", { p_team: tid() }); S.ui.st.renew = false; S.ui.st.copied = null; render(); toast(S.d.joins.length ? "새 링크를 만들었어요. 예전 신청은 남아 있어요" : "새 초대 링크를 만들었어요"); }
    catch (x) { toast(errText(x)); } finally { S.busy = false; }
  };
  A.invCopy = async () => { if (await copy(inviteUrl(S.d.team))) { S.ui.st.copied = "inv"; render(); toast("초대 링크를 복사했어요"); } };
  A.evCopy = async (t) => { const e = evById(t.dataset.id); if (e && linkOpen(e) && await copy(linkUrl(e))) { S.ui.st.copied = e.id; render(); toast("링크를 복사했어요"); } };
  A.jYes = async (t) => { try { await api.rpc("approve_join", { p_team: tid(), p_user: t.dataset.u }); await loadTeam(tid(), true); render(); toast("운영진으로 받았어요"); } catch (x) { toast(errText(x)); } };
  A.jNo = async (t) => { try { await api.del("join_requests", { team_id: tid(), user_id: t.dataset.u }); S.d.joins = S.d.joins.filter((j) => j.user_id !== t.dataset.u); render(); toast("거절했어요"); } catch (x) { toast(errText(x)); } };
  A.adAsk = (t) => { S.ui.st.kick = t.dataset.u; render(); };
  A.adKick = async () => { const u = S.ui.st.kick; try { await api.del("admins", { team_id: tid(), user_id: u }); S.d.admins = S.d.admins.filter((a) => a.user_id !== u); S.ui.st.kick = null; render(); toast("내보냈어요"); } catch (x) { toast(errText(x)); } };
  const prevClose = A.closeSheet;
  A.closeSheet = () => { if (S.ui.st) { S.ui.st.edit = null; S.ui.st.kick = null; } if (S.ui.ro) S.ui.ro.sheet = null; prevClose(); };

  // ---------- 경기 등록 링크 (/g/열쇠, 로그인 없음) ----------
  V.link = async (r) => {
    if (!S.link || S.link.token !== r.token) S.link = { token: r.token, info: await api.rpc("link_info", { p_token: r.token, p_device: deviceId() }).catch(() => NET), view: "form", who: "guest", name: "", num: "", p1: "", p2: "", by: "" };
    const L = S.link, info = L.info || { ok: false };
    const card = info.ok ? (() => { const k = kst(info.starts_at); return `<div class="card sh" style="display:flex;align-items:center;gap:12px;padding:14px;border-radius:14px">${teamLogo({ color: info.color, sport: info.sport }, 48)}<span style="flex:1;display:flex;flex-direction:column;gap:2px"><b style="font-size:17px">${esc(info.team)}</b><span class="bc" style="font-size:17px;font-weight:600">${k.date} ${k.dow} ${k.hm} 경기</span></span></div>`; })() : "";
    const head = `<div style="display:flex;align-items:center;gap:8px"><span class="bh" style="font-size:18px">매니볼</span><span class="note">로그인 없이 쓰는 경기 등록 링크</span></div>`;
    let body;
    if (info === NET) body = netFail();
    else if (!info.ok || L.view === "closed") body = `<div style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:36px 16px;border:2px dashed #121110;border-radius:16px;background:#fff;text-align:center"><b class="bh" style="font-size:26px">마감된 링크예요</b><span style="font-size:15px;line-height:1.5;color:#5B5650">이 경기 등록이 닫혔어요.<br>운영진에게 직접 말해 주세요.</span></div>`;
    else if (L.view === "form") {
      const isP = false, nm = L.name.trim(), sent = [nm, L.p1, L.p2, L.by.trim()].join("|"), stop = nm && L.stop && L.stop.sent === sent ? L.stop.why : "", bad = stop || (nm && !KO.test(nm)), byBad = !isP && L.by.trim() && !KO.test(L.by.trim());
      const ok = KO.test(nm) && !stop && !!L.p1 && (isP ? L.num !== "" : !byBad);
      const F = info.sport === "futsal";
      const kits = (F ? [["피보", 50, 15], ["아라", 20, 42], ["아라", 80, 42], ["픽소", 50, 64], ["골레이로", 50, 87]] : [["ST", 50, 10], ["LW", 16, 22], ["RW", 84, 22], ["CAM", 50, 28], ["CM", 50, 44], ["CDM", 50, 59], ["LB", 16, 66], ["RB", 84, 66], ["CB", 50, 76], ["GK", 50, 90]]).map(([code, x, y]) => {
        const rr = L.p1 === code ? 1 : L.p2 === code ? 2 : 0, gk = code === "GK" || code === "골레이로", long = code.length >= 4;
        return `<button type="button" class="mbj" data-act="lkPos" data-v="${code}" aria-pressed="${!!rr}" aria-label="${code}${rr ? ", " + rr + "선호" : ""}" style="position:absolute;left:${x}%;top:${y}%;transform:translate(-50%,-27px);display:flex;flex-direction:column;align-items:center;border:0;background:none;padding:0"><span class="kit" style="width:58px;height:54px">${kitSvg(rr === 1 ? "#FCD01A" : rr === 2 ? "#B8E9EB" : gk ? "#F08A24" : "#FFFFFF", rr ? 3.4 : 2.6)}<span class="code" style="padding-top:${long ? 6 : 8}px;font-size:${long ? 10 : code.length === 3 || /[가-힣]/.test(code) ? 13 : 16}px">${long ? code.slice(0, 2) + "\n" + code.slice(2) : code}</span></span>${rr ? `<span style="margin-top:-2px;font-size:11px;font-weight:700;line-height:1;padding:3px 7px;border:2px solid #121110;border-radius:999px;background:${rr === 1 ? "#121110" : "#fff"};color:${rr === 1 ? "#FCD01A" : "#121110"}">${rr}선호</span>` : '<span style="height:19px"></span>'}</button>`;
      }).join("");
      body = `<div style="display:flex;flex-direction:column;gap:16px">
        <div style="display:flex;align-items:center;gap:10px"><h1 class="bh" style="margin:0;font-size:30px">경기 용병 등록</h1></div>
        <div style="display:flex;gap:10px;align-items:flex-start"><label class="field" style="flex:1;min-width:0;font-size:14px">${isP ? "이름" : "용병 이름"}<input class="inp${bad ? " bad" : ""}" style="height:52px;font-size:17px" data-f="link.name" value="${esc(L.name)}" maxlength="10" placeholder="예: 정우진" autocomplete="off"><span style="font-size:12px;font-weight:500;color:${bad ? "#C2334D" : "#5B5650"}">${stop ? stop : bad ? "한글 2~10자로 적어 주세요" : "한글 2~10자"}</span></label>${isP ? `<label class="field" style="width:96px;font-size:14px">등번호<input class="inp bc" style="height:52px;font-size:20px" data-f="link.num" data-digits="1" inputmode="numeric" value="${esc(L.num)}" placeholder="0~99" maxlength="2"></label>` : ""}</div>
        <div style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;align-items:baseline;justify-content:space-between"><b style="font-size:14px">포지션</b><span class="note">2선호는 없어도 돼요</span></div><span class="note">유니폼을 누르면 1선호, 다른 유니폼을 한 번 더 누르면 2선호예요. 고른 걸 다시 누르면 빠져요.</span>
          <div role="group" aria-label="포지션 고르기" class="pitch" style="height:${F ? 360 : 500}px;background:repeating-linear-gradient(180deg,#64A823 0 50px,#5B9A1F 50px 100px)"><span class="pl box"></span><span class="pl mid"></span><span class="pl circ" style="width:56px;height:56px;margin:-30px 0 0 -30px"></span><span class="pl pa t" style="width:130px;height:40px;margin-left:-65px"></span><span class="pl pa b" style="width:130px;height:40px;margin-left:-65px"></span>${kits}</div>
          <div class="grid2">${[["1선호", L.p1 || "골라 주세요", L.p1 ? "#FCD01A" : "#fff", !!L.p1], ["2선호", L.p2 || "없음", L.p2 ? "#B8E9EB" : "#fff", !!L.p2]].map(([a, b, bg, on]) => `<span style="height:44px;display:flex;align-items:center;justify-content:space-between;padding:0 8px;white-space:nowrap;border:2px ${on ? "solid" : "dashed"} #121110;border-radius:10px;background:${bg};color:${on ? "#121110" : "var(--mute)"}"><span style="font-size:12px;font-weight:700">${a}</span><b class="bc" style="font-size:16px">${esc(b)}</b></span>`).join("")}</div></div>
        ${isP ? "" : `<label class="field" style="font-size:14px"><span>누가 데려오는지 <span style="font-weight:500;color:#5B5650">(없어도 돼요)</span></span><input class="inp${byBad ? " bad" : ""}" style="height:52px;font-size:17px" data-f="link.by" value="${esc(L.by)}" maxlength="10" placeholder="예: 이준호" autocomplete="off">${byBad ? '<span class="err" style="font-weight:500">한글 2~10자로 적거나 비워 두세요</span>' : ""}</label>`}
        <button type="button" class="btn big full ${ok ? "y lift" : "off"}" data-act="lkSend" aria-disabled="${!ok}" data-why="${stop ? stop : !KO.test(nm) ? "이름을 한글 2~10자로 적어 주세요" : !L.p1 ? "포지션을 골라 주세요" : isP && L.num === "" ? "등번호를 넣어 주세요" : "데려오는 사람 이름을 확인해 주세요"}">보내기</button>
        <span style="font-size:13px;color:#5B5650;line-height:1.5">${isP ? "운영진이 확인하면 선수 명단에 들어가요. 같은 번호가 있으면 운영진이 번호를 바꿔서 넣어요." : "보낸 뒤에는 고칠 수 없어요. 잘못 보냈으면 운영진에게 말해 주세요.<br><b>같은 기기나 같은 와이파이에서 3분 안에 5번 이상 보내면 차단돼 다시 쓸 수 없고, 그 기기의 등록과 그 와이파이에서 최근 3분 안에 보낸 등록은 다른 사람 것까지 지워져요. 3초 안에 4번 보내도 그 기기는 차단돼요.</b>"}</span></div>`;
    } else {
      body = `<div style="display:flex;flex-direction:column;align-items:center;gap:14px;padding:32px 16px;border:2px solid #121110;border-radius:16px;background:#fff;text-align:center"><span style="width:64px;height:64px;border:2px solid #121110;border-radius:50%;background:#B8E9EB;display:flex;align-items:center;justify-content:center"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#121110" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></span><b class="bh" style="font-size:26px">보냈어요</b><span style="font-size:15px;line-height:1.5">${esc(L.doneLine)}</span><span class="note">같은 기기나 같은 와이파이에서 3분 안에 5번 이상 보내면 차단돼 다시 쓸 수 없고, 그 기기의 등록과 그 와이파이에서 최근 3분 안에 보낸 등록은 다른 사람 것까지 지워져요. 3초 안에 4번 보내도 그 기기는 차단돼요.</span><button type="button" class="btn y full lift" style="height:52px;font-size:16px" data-act="lkAgain">한 명 더 등록</button></div>`;
    }
    return `<div class="page pad20 nonav" style="padding-top:24px;gap:16px">${head}${card}${body}</div>`;
  };
  // 경기 등록 링크는 용병만 받는다 (선수 등록은 운영진이 선수 탭에서 직접)
  A.lkAgain = () => { Object.assign(S.link, { view: "form", who: "guest", name: "", num: "", p1: "", p2: "", by: "" }); render(); };
  A.lkPos = (t) => {
    const L = S.link, c = t.dataset.v;
    if (L.p1 === c) { L.p1 = L.p2 || ""; L.p2 = ""; } else if (L.p2 === c) L.p2 = ""; else if (!L.p1) L.p1 = c; else L.p2 = c;
    render();
  };
  A.lkSend = async (t) => {
    const L = S.link; if (L.sending) return; L.sending = true; t.setAttribute("aria-disabled", "true");
    try {
      const r = await api.rpc("link_submit", { p_token: L.token, p_device: deviceId(), p_kind: "guest", p_name: L.name.trim(), p_num: L.who === "player" ? parseInt(L.num, 10) : null, p_p1: L.p1, p_p2: L.p2 || "", p_by: L.who === "guest" ? L.by.trim() : "" });
      const who = `${L.name.trim()} (${L.p1}${L.p2 ? "/" + L.p2 : ""})${L.by.trim() ? ", " + L.by.trim() + " 지인" : ""}. `, stop = (why) => { L.stop = { sent: [L.name.trim(), L.p1, L.p2, L.by.trim()].join("|"), why }; toast(why); };
      if (r && r.hold) { L.doneLine = who + "같은 이름이 있어 운영진이 확인하면 올라가요."; L.view = "done"; }
      else if (r && r.many) stop("저장되지 않았어요. 운영진에게 말해 주세요");
      else if (r && r.dup) stop("이미 보냈어요. 다시 보내지 않아도 돼요"); // 저장하지 않았다
      else if (r && r.ok) { L.doneLine = L.who === "player" ? `${L.name.trim()} (${parseInt(L.num, 10)}번, ${L.p1}${L.p2 ? "/" + L.p2 : ""}). 운영진이 확인하면 선수 명단에 들어가요.` : who + "운영진 화면에 올라갔어요."; L.view = "done"; }
      else if (r && r.bad) toast("적은 내용을 다시 확인해 주세요");
      else if (r && r.full) toast("이 경기 링크로 더 받을 수 없어요. 운영진에게 말해 주세요");
      else if (r && r.wait) toast("잠시 뒤 다시 보내 주세요");
      else L.view = "closed";
    } catch (x) { toast("보내지 못했어요. 인터넷 연결을 확인해 주세요"); }
    finally { L.sending = false; render(); }
  };

  installLineup(C, { tid, sport, fs, evById, guestsOf });
}
