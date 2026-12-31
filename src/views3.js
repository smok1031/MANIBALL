// 라인업 자동 배치 (시안의 동작 그대로: 쿼터별 배치, 고정, 바꾸기, 쉬는 사람 넣기, 끌어 옮기기, 포메이션 팝업)
import { S, esc, toast, kst, evTitle, errText, activePlayers, att, render, api, PV, pv, POS, QN, formsFor, zonesFor, gkLine, build, fitOf, effMin, JERSEY } from "./main.js";

export function installLineup(C, H) {
  const { V, A, ICON, back, kitSvg, sheet, nav } = C;
  const { tid, sport, fs, evById, guestsOf } = H;

  function people(e) {
    const Q = QN(sport()), all = Array.from({ length: Q }, (_, i) => i + 1);
    const ps = activePlayers().filter((p) => { const a = att(e.id, p.id); return a && (a.status === "yes" || (a.status === "late" && !fs())); })
      .map((p) => { const a = att(e.id, p.id); return { id: p.id, name: p.name, p1: p.p1, p2: p.p2 || "", qs: a.status === "late" && a.quarters && a.quarters.length ? a.quarters.slice().sort() : all, guest: false }; });
    return ps.concat(guestsOf(e.id).map((g) => ({ id: g.id, name: g.name, p1: g.p1, p2: g.p2 || "", qs: all, guest: true })));
  }
  // 저장된 라인업은 믿지 않고 값을 하나씩 확인한다. 자리 값은 숫자로만 바꿔 쓴다
  const obj = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {});
  const pct = (v) => { const n = Number(v); return v != null && Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : null; };
  function cleanLay(q) {
    const out = {};
    Object.entries(obj(q)).forEach(([k, list]) => {
      if (!Array.isArray(list)) return;
      out[k] = list.slice(0, 11).map((s) => {
        const o = {}, x = pct(obj(s).x), y = pct(obj(s).y);
        if (POS[sport()].includes(obj(s).code)) o.code = s.code;
        if (x != null && y != null) { o.x = x; o.y = y; }
        return o;
      });
    });
    return out;
  }
  const cleanPins = (p) => { const out = {}; Object.entries(obj(p)).forEach(([k, v]) => { out[k] = obj(v); }); return out; };
  const sig = (pp) => pp.map((p) => p.id + ":" + p.qs.join("")).sort().join("|");

  function state(e, pp) {
    let st = S.lu[e.id];
    if (!st) {
      st = S.lu[e.id] = { size: 5, form: null, q: 0, seed: 0, plan: null, key: "", qlay: {}, pins: {}, sheet: null, ld: null, note: "" };
      const saved = S.d.lineups.find((l) => l.event_id === e.id);
      if (saved && saved.data) {
        const d = saved.data;
        st.size = [4, 5, 6].includes(d.size) ? d.size : 5; st.form = Number.isInteger(d.form) && d.form >= 0 ? d.form : null; st.seed = Number.isFinite(d.seed) ? d.seed : 0; st.qlay = cleanLay(d.qlay); st.pins = cleanPins(d.pins);
        if (d.sig === sig(pp) && Array.isArray(d.plan)) { st.plan = d.plan.map(obj); st.key = d.key; st.note = "저장한 라인업이에요 (" + kst(saved.updated_at).date + " " + kst(saved.updated_at).hm + ")"; }
        else st.note = "저장한 뒤 참석이 바뀌어서 다시 배치했어요. 마음에 들면 다시 저장해 주세요.";
      }
    }
    S.lu.cur = st;
    return st;
  }

  function model(e) {
    const pp = people(e), st = state(e, pp), F = fs(), Q = QN(sport());
    const forms = formsFor(sport(), st.size), zones = zonesFor(sport());
    const byId = {}; pp.forEach((p) => { byId[p.id] = p; });
    // 설정 탭의 최소 쿼터 보장 (없으면 끔)
    const minQ = Math.min(S.d.team.min_q || 0, Q);
    const fits = forms.map((_, k) => fitOf(pp, forms, k, Q, minQ));
    const best = fits.indexOf(Math.max.apply(null, fits));
    const fi = st.form == null ? best : Math.min(st.form, forms.length - 1);
    const eff = effMin(pp, forms, fi, Q, minQ);
    const key = (F ? "f" : "s") + st.size + ":" + fi + ":" + st.seed + (minQ ? ":m" + minQ : "");
    const pKey = (F ? "f" + st.size : "s") + ":" + fi;
    const pins = st.pins[pKey] || {};
    let plan = st.key === key && st.plan ? st.plan : null;
    if (!plan) { plan = build(pp, forms, fi, Q, st.seed, pins, eff); st.plan = plan; st.key = key; }
    const q = Math.min(st.q, Q - 1), asg = plan[q] || {};
    const qKey = pKey + ":" + q;
    const LAY = st.qlay[qKey] || null;
    const SL = forms[fi].slots.map((s, i) => Object.assign({}, s, LAY && LAY[i] ? LAY[i] : {}));
    const onIds = new Set(Object.values(asg).map(String));
    const restP = pp.filter((p) => p.qs.includes(q + 1) && !onIds.has(String(p.id)));
    return { pp, st, F, Q, forms, zones, byId, fits, best, fi, key, pKey, pins, plan, q, asg, qKey, LAY, SL, restP, minQ, eff };
  }
  const zoneOf = (zones, x, y, cur) => { const z = zones.find((r) => x >= r[1] && x < r[3] && y >= r[2] && y < r[4]); return z ? z[0] : cur; };

  // 포메이션 탭: 다가오는 경기(시작 6시간 뒤까지)를 골라 라인업을 짠다
  function evChips(list, curId) {
    if (!list.length) return "";
    return `<div role="group" aria-label="경기 고르기" class="evchips">${list.map((x) => { const k = kst(x.starts_at), on = x.id === curId;
      return `<a href="#/t/${tid()}/lineup/${x.id}" class="evchip${on ? " on" : ""}" ${on ? 'aria-current="true"' : ""}><b class="bc">${k.date} ${k.dow}</b><span>${esc(evTitle(x))}</span></a>`; }).join("")}</div>`;
  }
  V.lineup = (r) => {
    const now = Date.now();
    const up = S.d.events.filter((x) => new Date(x.starts_at).getTime() > now - 6 * 3600000).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    if (!r.eid && up.length) r.eid = up[0].id;
    const e = r.eid ? evById(r.eid) : null;
    const list = e && !up.some((x) => x.id === e.id) ? [e].concat(up) : up;
    const head = (sub, btn) => `<header class="hdr"><span style="flex:1;min-width:0;display:flex;flex-direction:column"><h1 class="h1">포메이션</h1><span style="font-size:12px">${sub}</span></span>${btn || ""}</header>${evChips(list, e && e.id)}`;
    if (!e) return `<div class="page">${head("다가오는 경기가 없어요")}<div class="card" style="padding:16px;display:flex;flex-direction:column;gap:8px"><b style="font-size:16px">다가오는 경기가 없어요</b><span class="note">일정 탭에서 일정을 올리면 여기서 쿼터별로 자동 배치돼요.</span></div>${nav(2)}</div>`;
    const M = model(e), { pp, st, F, Q, forms, zones, byId, fits, best, fi, q, asg, SL, restP, pins } = M;
    if (!pp.length) return `<div class="page">${head("참석 입력 전")}<div class="card" style="padding:16px;display:flex;flex-direction:column;gap:10px;align-items:flex-start"><b style="font-size:16px">아직 참석 입력 전이에요</b><span class="note">일정 탭에서 이 경기 참석을 넣으면 여기서 쿼터별로 자동 배치돼요.</span><a href="#/t/${tid()}/e/${e.id}" class="btn y s" style="text-decoration:none">참석 입력하러 가기</a></div>${nav(2)}</div>`;
    const isPinned = (si) => pins[q + "_" + si] != null;
    const nLate = pp.filter((p) => p.qs.length < Q).length, nG = pp.filter((p) => p.guest).length;
    const sub = "참석 " + pp.length + "명" + (nLate || nG ? " (" + [nLate ? "늦참 " + nLate : "", nG ? "용병 " + nG : ""].filter(Boolean).join(", ") + ")" : "");
    const fitPx = (t) => { const u = [...String(t)].reduce((acc, c) => acc + (/[가-힣]/.test(c) ? 0.95 : 0.74), 0) || 1; return Math.max(10, Math.min(16, Math.floor((F ? 37 : 33) / u))); };
    const slots = SL.map((s, si) => {
      const p = byId[asg[si]], code = s.code, isSel = !!(st.sheet && st.sheet.slot === si), off = !!(p && p.p1 !== code && p.p2 !== code), pinned = isPinned(si) && !!p, two = [...code].length >= 4;
      const pinSvg = pinned ? '<svg width="22" height="26" viewBox="0 0 22 26" aria-hidden="true" style="width:22px;height:26px;position:absolute;left:8px;top:-3px;z-index:3;overflow:visible;pointer-events:none"><ellipse cx="13.5" cy="22.6" rx="6" ry="2" fill="rgba(18,17,16,.3)"/><ellipse cx="8" cy="23" rx="2.2" ry="1.2" fill="#121110"/><g transform="rotate(22 8 23)"><line x1="8" y1="14" x2="8" y2="23" stroke="#121110" stroke-width="2" stroke-linecap="round"/><path d="M4 14h8l-1.5-4V6.5h1V4.5h-7v2h1V10z" fill="#14BBC2" stroke="#121110" stroke-width="1.6" stroke-linejoin="round"/></g></svg>' : "";
      return `<button type="button" class="kitbtn${isSel ? " sel" : ""}" data-act="luSlot" data-si="${si}" aria-label="${esc(code)} 자리 ${esc(p ? p.name : "빈자리")}${pinned ? ", 고정" : ""}" style="left:${s.x}%;top:${s.y}%"><span class="kit" style="${F ? "width:72px;height:67px" : "width:64px;height:60px"}">${pinSvg}${kitSvg(si === 0 ? "#F08A24" : "#FFFFFF", isSel ? 3.4 : 1.9)}<span class="code" style="padding-top:${F ? 17 : 15}px;white-space:${two ? "pre-line" : "nowrap"};font-size:${two ? 12 : fitPx(code)}px">${esc(two ? code.slice(0, 2) + "\n" + code.slice(2) : code)}</span></span><span class="ntag${isSel ? " sel" : pinned ? " pin" : off ? " off" : !p ? " empty" : ""}">${p && p.guest ? '<span class="gdot" aria-hidden="true">용</span>' : ""}${esc(p ? p.name : "빈자리")}</span></button>`;
    }).join("");
    const zoneHtml = zones.map((z) => `<span class="zone" data-z="${esc(z[0])}" style="display:none;left:${z[1]}%;top:${z[2]}%;width:${z[3] - z[1]}%;height:${z[4] - z[2]}%"><span>${esc(z[0])}</span></span>`).join("");
    const counts = {}; M.plan.forEach((a) => Object.values(a).forEach((id) => { counts[id] = (counts[id] || 0) + 1; }));
    // 최소 쿼터: 자리가 모자라 못 맞추면 노란 안내, 고정하거나 바꾼 자리 때문에 모자란 사람은 분홍 안내와 빨간 숫자
    const { minQ, eff } = M, lack = minQ > 0 && eff < minQ;
    const short = eff > 0 ? pp.filter((p) => (counts[p.id] || 0) < Math.min(eff, p.qs.length)) : [];
    const shortIds = new Set(short.map((p) => String(p.id)));
    const minHtml = minQ > 0 ? `<div style="display:flex;align-items:center;gap:8px;font-size:12px"><span style="flex:none;font-weight:700;border:2px solid #121110;border-radius:6px;padding:1px 8px;background:#B8E9EB">최소 ${minQ}쿼터 보장</span><span class="note">설정 탭에서 바꿔요</span></div>`
      + (lack ? `<div role="status" style="display:flex;flex-direction:column;gap:4px;padding:10px 12px;border:2px solid #121110;border-radius:12px;background:#FFF1A8"><b style="font-size:14px">최소 ${minQ}쿼터는 못 맞춰요</b><span class="note" style="line-height:1.45">참석 ${pp.length}명이라 자리가 모자라요. ${eff > 0 ? "대신 모두 " + eff + "쿼터 이상 뛰게 배치했어요." : "대신 출전 쿼터가 고르게 되도록 배치했어요."}</span></div>` : "")
      + (short.length ? `<div role="status" style="display:flex;flex-direction:column;gap:4px;padding:10px 12px;border:2px solid #121110;border-radius:12px;background:#FBE3E6"><b style="font-size:14px">최소 ${eff}쿼터를 못 채운 사람 ${short.length}명</b><span style="font-size:13px;font-weight:700;line-height:1.45">${short.map((p) => esc(p.name) + " " + (counts[p.id] || 0) + "쿼터").join(", ")}</span><span class="note" style="line-height:1.45">고정하거나 바꾼 자리 때문에 모자라요. 다시 자동 배치를 누르면 맞춰져요.</span></div>` : "") : "";
    const table = pp.map((p, i) => `<div style="display:flex;align-items:center;gap:10px;padding:8px 12px;border-top:${i ? "2px solid #EFE8DA" : "0"}"><span style="flex:1;min-width:0;font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.name)}${p.guest ? " (용병)" : ""}</span><span style="display:flex;gap:3px">${M.plan.map((a, qi) => { const on = Object.values(a).map(String).includes(String(p.id)), here = p.qs.includes(qi + 1); return `<span style="width:${Q > 4 ? 12 : 18}px;height:14px;border-radius:3px;border:2px ${here ? "solid" : "dashed"} #121110;background:${on ? "#121110" : "#fff"}"></span>`; }).join("")}</span><b class="bc" style="width:22px;text-align:right;font-size:18px;color:${shortIds.has(String(p.id)) ? "#C2334D" : "#121110"}">${counts[p.id] || 0}</b></div>`).join("");
    return `<div class="page">
    ${head(sub, '<button type="button" class="btn s" style="height:40px" data-act="luReroll">다시 자동 배치</button>')}
    ${F ? `<div style="display:flex;align-items:center;gap:8px"><span class="lbl" style="flex:none">몇 대 몇</span><div role="group" aria-label="몇 대 몇" style="display:flex;gap:6px">${[4, 5, 6].map((z) => `<button type="button" data-act="luSize" data-v="${z}" aria-pressed="${st.size === z}" class="bc" style="height:36px;padding:0 12px;border:2px solid #121110;border-radius:10px;font-size:16px;font-weight:700;background:${st.size === z ? "#121110" : "#fff"};color:${st.size === z ? "#fff" : "#121110"}">${z}대${z}</button>`).join("")}</div></div>` : ""}
    <div style="display:flex;align-items:center;gap:8px"><span class="lbl" style="flex:none">포메이션</span><button type="button" class="lift" data-act="luForms" aria-haspopup="dialog" aria-label="포메이션 바꾸기, 지금 ${esc(forms[fi].name)} 맞는 정도 ${fits[fi]}%" style="flex:none;height:40px;padding:0 10px 0 12px;display:inline-flex;align-items:center;gap:8px;border:2px solid #121110;border-radius:10px;background:#FCD01A;box-shadow:3px 3px 0 #121110"><b class="bc" style="font-size:20px;line-height:1;white-space:nowrap">${esc(forms[fi].name)}</b><span style="font-size:11px;font-weight:700">${fits[fi]}%</span><span aria-hidden="true" style="width:20px;height:20px;border-radius:50%;background:#121110;display:flex;align-items:center;justify-content:center"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#FCD01A" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></span></button><span style="flex:1;min-width:0;font-size:12px;color:#5B5650;line-height:1.35">${fi === best ? "참석 인원에 가장 잘 맞아요" : "추천은 " + esc(forms[best].name) + " (" + fits[best] + "%)"}</span></div>
    ${minHtml}
    <div role="group" aria-label="쿼터" style="display:grid;grid-template-columns:repeat(${Q},minmax(0,1fr));gap:4px">${Array.from({ length: Q }, (_, i) => `<button type="button" data-act="luQ" data-v="${i}" aria-pressed="${i === q}" class="bc" style="height:36px;border:2px solid #121110;border-radius:8px;font-size:16px;font-weight:700;background:${i === q ? "#121110" : "#fff"};color:${i === q ? "#fff" : "#121110"}">${i + 1}Q</button>`).join("")}</div>
    <div class="pitch" id="court" style="height:560px"><span class="pl box"></span><span class="pl mid"></span><span class="pl circ"></span><span class="pl pa t"></span><span class="pl pa b"></span>${zoneHtml}${slots}</div>
    <div style="display:flex;gap:10px"><button type="button" class="btn" style="height:52px;border-radius:14px;font-size:15px" data-act="luPhoto">사진으로 저장</button><button type="button" class="btn y" style="flex:1;height:52px;border-radius:14px;font-size:16px;box-shadow:4px 4px 0 #121110" data-act="luSave">이 라인업 저장</button></div>
    ${st.note ? `<span class="note">${esc(st.note)}</span>` : ""}
    ${M.LAY ? `<div style="display:flex;align-items:center;gap:8px;font-size:13px"><button type="button" class="btn s" data-act="luResetLay">기본 배치로</button><span class="note">이 쿼터만 자리를 옮겼어요</span></div>` : ""}
    <span class="note">유니폼을 누르면 이 쿼터에 고정하거나 다른 사람으로 바꿀 수 있어요. 끌어서 구역 선을 넘기면 지금 쿼터의 포지션이 바뀌어요. 핀과 하늘색 이름표는 고정, 회색 이름표는 선호 밖 포지션, 주황 유니폼은 골키퍼예요.</span>
    <div style="display:flex;flex-direction:column;gap:8px"><b style="font-size:14px">${q + 1}Q 쉬는 사람</b><div style="display:flex;flex-wrap:wrap;gap:6px">${restP.map((p) => `<button type="button" data-act="luRest" data-id="${p.id}" style="height:36px;padding:0 12px;border:2px dashed #121110;border-radius:10px;font-size:13px;font-weight:700;background:${st.sheet && st.sheet.id === p.id ? "#FCD01A" : "#fff"}">${esc(p.name)}${p.guest ? " (용병)" : ""}</button>`).join("") || '<span class="note" style="font-size:13px">이 쿼터는 모두 뛰어요</span>'}</div></div>
    <div class="card sh" style="overflow:hidden"><div style="display:flex;align-items:center;padding:8px 12px;background:#121110;color:#FBF7EF;font-size:12px;font-weight:700"><span style="flex:1">출전 쿼터</span><span>이번 경기</span></div>${table || '<div class="empty">아직 없어요</div>'}</div>
    ${nav(2)}${sheetHtml(M)}
  </div>`;
  };

  // 팝업
  const bigBtn = (on, off) => `height:60px;display:flex;align-items:center;gap:12px;padding:0 14px 0 10px;border:2px ${off ? "dashed" : "solid"} #121110;border-radius:14px;font-size:16px;font-weight:700;color:#121110;opacity:${off ? 0.4 : 1};background:${on ? "#B8E9EB" : "#fff"};box-shadow:${on || off ? "none" : "3px 3px 0 #121110"}`;
  const iconBox = (bg) => `flex:none;width:38px;height:38px;border:2px solid #121110;border-radius:10px;display:flex;align-items:center;justify-content:center;background:${bg}`;
  const prefOf = (p, c) => (p.p1 === c ? "1선호" : p.p2 === c ? "2선호" : "");
  const card = (o) => { const short = [...o.code].length >= 4; return `<button type="button" class="lift" data-act="${o.act}" ${o.data} aria-label="${esc(o.name + ", " + o.code + (o.badge ? ", " + o.badge : ""))}" style="position:relative;min-height:108px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:6px;padding:22px 4px 10px;border:2px ${o.rest ? "dashed" : "solid"} #121110;border-radius:12px;background:${o.badge ? "#FFF8D6" : "#fff"}"><span class="kit" style="width:54px;height:50px">${kitSvg(o.rest ? "#FBF7EF" : o.gk ? "#F08A24" : "#FFFFFF", 2.6, o.rest ? "4 3" : "none")}<span class="code" style="padding-top:${short ? 10 : 13}px;font-size:${short ? 10 : /[가-힣]/.test(o.code) ? 11 : [...o.code].length > 2 ? 12 : 14}px;color:${o.rest ? "var(--mute)" : "#121110"}">${esc(short ? o.code.slice(0, 2) + "\n" + o.code.slice(2) : o.code)}</span></span><b style="max-width:100%;font-size:13px;line-height:1.25;word-break:keep-all;text-align:center">${esc(o.name)}</b>${o.badge ? `<span style="position:absolute;top:5px;right:5px;font-size:11px;font-weight:700;background:#121110;color:#FBF7EF;border-radius:6px;padding:0 5px;line-height:18px">${o.badge}</span>` : ""}</button>`; };
  const rank = (o) => (o.badge === "1선호" ? 2 : o.badge === "2선호" ? 1 : 0);
  function sheetHtml(M) {
    const { st, F, forms, fits, best, fi, q, asg, SL, restP, byId, pins } = M;
    const sh = st.sheet; if (!sh) return "";
    const isPinned = (si) => pins[q + "_" + si] != null;
    const hd = (title, tag, canBack) => `<div class="dlghd">${canBack ? `<button type="button" class="iconbtn" style="width:36px;height:36px;border-radius:10px" data-act="luBack" aria-label="뒤로">${ICON.back}</button>` : ""}<b>${esc(title)}</b><span class="tag">${esc(tag)}</span></div>`;
    const grid = (items, cols) => `<div style="max-height:560px;overflow-y:auto;display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:8px;padding:2px">${items}</div>`;
    if (sh.forms) {
      return sheet(hd("포메이션 고르기", F ? st.size + "대" + st.size : "참석 " + M.pp.length + "명") + grid(forms.map((f, k) => `<button type="button" class="lift" data-act="luForm" data-v="${k}" aria-pressed="${k === fi}" aria-label="${esc(f.name)}, 맞는 정도 ${fits[k]}%${k === best ? ", 추천" : ""}" style="position:relative;display:flex;flex-direction:column;gap:8px;padding:8px;border:2px solid #121110;border-radius:12px;background:${k === fi ? "#FCD01A" : "#fff"};text-align:left"><span aria-hidden="true" style="position:relative;display:block;height:104px;border:2px solid #121110;border-radius:8px;background:repeating-linear-gradient(180deg,#64A823 0 13px,#5B9A1F 13px 26px);overflow:hidden"><span style="position:absolute;left:0;right:0;top:50%;border-top:2px solid rgba(251,247,239,.85)"></span><span style="position:absolute;left:50%;top:50%;width:22px;height:22px;margin:-12px 0 0 -12px;border:2px solid rgba(251,247,239,.85);border-radius:50%"></span>${f.slots.map((t, si) => `<span style="position:absolute;left:${t.x}%;top:${t.y}%;width:10px;height:10px;margin:-6px 0 0 -6px;border:2px solid #121110;border-radius:50%;background:${si === 0 ? "#F08A24" : "#fff"}"></span>`).join("")}</span><span style="display:flex;align-items:baseline;justify-content:space-between;gap:4px"><b class="bc" style="font-size:22px;line-height:1;white-space:nowrap">${esc(f.name)}</b><span style="font-size:12px;font-weight:700">${fits[k]}%</span></span>${k === best ? '<span style="position:absolute;top:4px;right:4px;font-size:11px;font-weight:700;background:#121110;color:#FCD01A;border-radius:6px;padding:0 6px;line-height:18px">추천</span>' : ""}</button>`).join(""), 2) + '<span class="note">숫자는 참석한 사람들의 1선호, 2선호 포지션과 맞는 정도예요. 바꾸면 모든 쿼터가 새 포메이션으로 다시 배치돼요.</span>');
    }
    if (sh.slot != null && SL[sh.slot]) {
      const si = sh.slot, code = SL[si].code, cur = byId[asg[si]], pinOn = isPinned(si) && !!cur;
      if (!sh.list) {
        return sheet(hd(cur ? cur.name : "빈자리", (q + 1) + "Q " + code) + `<div style="display:flex;flex-direction:column;gap:10px"><button type="button" class="lift" data-act="luPin" aria-pressed="${pinOn}" aria-disabled="${!cur}" style="${bigBtn(pinOn, !cur)}"><span style="${iconBox(pinOn ? "#FFFFFF" : "#B8E9EB")}">${ICON.pin}</span><span style="flex:1;text-align:left">${pinOn ? "고정 풀기" : "이 쿼터 고정"}</span><span style="font-size:12px;font-weight:500;color:#5B5650">${pinOn ? "지금 고정됨" : "자동 배치해도 그대로"}</span></button><button type="button" class="lift" data-act="luToSwap" aria-disabled="${pinOn}" data-why="고정을 먼저 풀어 주세요" style="${bigBtn(false, pinOn)}"><span style="${iconBox("#FCD01A")}">${ICON.swap}</span><span style="flex:1;text-align:left">다른 사람과 바꾸기</span>${ICON.chev}</button></div>`);
      }
      const restC = restP.map((p) => ({ act: "luSwapRest", data: `data-id="${p.id}"`, name: p.name, code: "쉼", badge: prefOf(p, code), rest: true }));
      const fieldC = SL.map((t, sj) => ({ sj, t, p: byId[asg[sj]] })).filter((o) => o.sj !== si && o.p && !isPinned(o.sj)).map((o) => ({ act: "luSwapSlot", data: `data-sj="${o.sj}"`, name: o.p.name, code: o.t.code, badge: prefOf(o.p, code), gk: o.sj === 0 }));
      return sheet(hd((cur ? cur.name : "빈자리") + " 바꾸기", (q + 1) + "Q " + code, true) + grid(restC.concat(fieldC).sort((x, y) => rank(y) - rank(x)).map(card).join(""), 3));
    }
    if (sh.id != null && byId[sh.id]) {
      const p = byId[sh.id];
      const c2 = SL.map((t, sj) => ({ sj, t, o: byId[asg[sj]] })).filter(({ sj, o }) => !(isPinned(sj) && o)).map(({ sj, t, o }) => ({ act: "luPut", data: `data-sj="${sj}"`, name: o ? o.name : "빈자리", code: t.code, badge: prefOf(p, t.code), gk: sj === 0 }));
      return sheet(hd(p.name + " 넣을 자리", (q + 1) + "Q") + grid(c2.sort((x, y) => rank(y) - rank(x)).map(card).join(""), 3));
    }
    return "";
  }

  const cur = () => { const e = evById(S.route.eid); return model(e); };
  const setPlan = (M, np) => { M.st.plan = np; M.st.key = M.key; M.st.sheet = null; render(); };
  A.luReroll = () => { const st = S.lu.cur; Object.assign(st, { seed: st.seed + 1, plan: null, key: "", qlay: {}, sheet: null, note: "" }); render(); };
  A.luSize = (t) => { Object.assign(S.lu.cur, { size: +t.dataset.v, form: null, plan: null, key: "", sheet: null }); render(); };
  A.luForms = () => { S.lu.cur.sheet = { forms: true }; render(); };
  A.luForm = (t) => { Object.assign(S.lu.cur, { form: +t.dataset.v, plan: null, key: "", sheet: null }); render(); };
  A.luQ = (t) => { Object.assign(S.lu.cur, { q: +t.dataset.v, sheet: null }); render(); };
  A.luSlot = (t) => { if (S.lu.cur._moved) { S.lu.cur._moved = false; return; } S.lu.cur.sheet = { slot: +t.dataset.si }; render(); };
  A.luRest = (t) => { S.lu.cur.sheet = { id: t.dataset.id }; render(); };
  A.luBack = () => { const sh = S.lu.cur.sheet; S.lu.cur.sheet = { slot: sh.slot }; render(); };
  A.luToSwap = () => { const sh = S.lu.cur.sheet; S.lu.cur.sheet = { slot: sh.slot, list: true }; render(); };
  A.luPin = () => {
    const M = cur(), si = M.st.sheet.slot; if (M.asg[si] == null) return;
    const np = Object.assign({}, M.pins), k = M.q + "_" + si;
    if (np[k] != null) delete np[k]; else np[k] = M.asg[si];
    M.st.pins = Object.assign({}, M.st.pins, { [M.pKey]: np }); render();
  };
  const swap = (M, si, other) => { const np = M.plan.map((x) => Object.assign({}, x)), a = np[M.q]; if (other.slot != null) { const t2 = a[si]; a[si] = a[other.slot]; if (t2 == null) delete a[other.slot]; else a[other.slot] = t2; } else a[si] = other.id; setPlan(M, np); };
  A.luSwapRest = (t) => { const M = cur(); swap(M, M.st.sheet.slot, { id: t.dataset.id }); };
  A.luSwapSlot = (t) => { const M = cur(); swap(M, M.st.sheet.slot, { slot: +t.dataset.sj }); };
  A.luPut = (t) => { const M = cur(); swap(M, +t.dataset.sj, { id: M.st.sheet.id }); };
  A.luResetLay = () => { const M = cur(); M.st.qlay = Object.assign({}, M.st.qlay, { [M.qKey]: null }); render(); };
  A.luSave = async () => {
    const e = evById(S.route.eid), M = cur(), st = M.st;
    const data = { size: st.size, form: M.fi, seed: st.seed, key: M.key, plan: M.plan, qlay: st.qlay, pins: st.pins, sig: sig(M.pp), people: M.pp.map((p) => ({ id: p.id, name: p.name, guest: p.guest })) };
    try {
      const [row] = await api.ups("lineups", { event_id: e.id, team_id: tid(), data, updated_at: new Date().toISOString() }, "event_id");
      S.d.lineups = S.d.lineups.filter((l) => l.event_id !== e.id).concat([row || { event_id: e.id, team_id: tid(), data, updated_at: new Date().toISOString() }]);
      st.note = "저장한 라인업이에요 (" + kst(new Date().toISOString()).date + " " + kst(new Date().toISOString()).hm + ")"; render(); toast("라인업을 저장했어요");
    } catch (x) { toast(errText(x)); }
  };

  // 끌어 옮기기: 끄는 동안은 그 유니폼만 움직이고, 놓으면 구역에 맞는 포지션으로 바뀐다 (지금 쿼터만)
  V.after.lineup = () => {
    const court = document.getElementById("court"); if (!court) return;
    let g = null;
    const at = (ev) => { const r = court.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * 100, (ev.clientY - r.top) / r.height * 100]; };
    court.addEventListener("pointerdown", (ev) => {
      const b = ev.target.closest(".kitbtn"); if (!b) return;
      const pt = at(ev); g = { b, si: +b.dataset.si, x0: pt[0], y0: pt[1], moved: false };
      try { b.setPointerCapture(ev.pointerId); } catch (x) { /* 없음 */ }
    });
    court.addEventListener("pointermove", (ev) => {
      if (!g) return;
      const M = cur(), pt = at(ev);
      if (!g.moved && Math.abs(pt[0] - g.x0) + Math.abs(pt[1] - g.y0) < 2.5) return;
      if (!g.moved) { g.moved = true; g.b.classList.add("drag"); court.querySelectorAll(".zone").forEach((z) => { z.style.display = "block"; }); }
      const gl = gkLine(sport());
      const x = Math.max(8, Math.min(92, pt[0])), y = g.si === 0 ? Math.max(gl + 3, Math.min(93, pt[1])) : Math.max(8, Math.min(gl - 2, pt[1]));
      g.x = x; g.y = y; g.b.style.left = x + "%"; g.b.style.top = y + "%";
      const code = zoneOf(M.zones, x, y, M.SL[g.si].code);
      court.querySelectorAll(".zone").forEach((z) => z.classList.toggle("on", z.dataset.z === code));
      const c = g.b.querySelector(".code"); if (c) c.textContent = [...code].length >= 4 ? code.slice(0, 2) + "\n" + code.slice(2) : code;
    });
    const up = () => {
      if (!g) return; const gg = g; g = null;
      if (!gg.moved) return;
      const M = cur(); M.st._moved = true; setTimeout(() => { if (S.lu.cur) S.lu.cur._moved = false; }, 0);
      const lay = M.SL.map((s) => ({ code: s.code, x: s.x, y: s.y }));
      lay[gg.si] = { code: zoneOf(M.zones, gg.x, gg.y, M.SL[gg.si].code), x: Math.round(gg.x), y: Math.round(gg.y) };
      M.st.qlay = Object.assign({}, M.st.qlay, { [M.qKey]: lay }); render();
    };
    court.addEventListener("pointerup", up); court.addEventListener("pointercancel", up);
  };

  // 사진으로 저장: 모든 쿼터 경기장을 한 장에
  A.luPhoto = async () => {
    const e = evById(S.route.eid), M = cur(), Q = M.Q, cols = 2, rows = Math.ceil(Q / cols);
    const W = 1080, pad = 40, gw = (W - pad * 3) / 2, gh = gw * 1.38, head = 150;
    const H = head + rows * (gh + 70) + pad;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const c = cv.getContext("2d");
    try { await document.fonts.ready; } catch (x) { /* 글꼴 */ }
    c.fillStyle = "#FBF7EF"; c.fillRect(0, 0, W, H);
    c.fillStyle = "#121110"; c.font = "48px 'Black Han Sans', sans-serif"; c.textBaseline = "top";
    const k = kst(e.starts_at);
    c.fillText(S.d.team.name + " 라인업", pad, 36);
    c.font = "700 28px 'IBM Plex Sans KR', sans-serif";
    c.fillText(k.date + " " + k.dow + " " + k.hm + "  " + evTitle(e) + "  " + M.forms[M.fi].name, pad, 98);
    const jp = new Path2D(JERSEY);
    for (let qi = 0; qi < Q; qi++) {
      const cx = pad + (qi % cols) * (gw + pad), cy = head + Math.floor(qi / cols) * (gh + 70);
      c.fillStyle = "#121110"; c.font = "700 30px 'Barlow Condensed', sans-serif"; c.fillText((qi + 1) + "Q", cx, cy);
      const py = cy + 42;
      for (let s = 0; s < 10; s++) { c.fillStyle = s % 2 ? "#5B9A1F" : "#64A823"; c.fillRect(cx, py + s * gh / 10, gw, gh / 10 + 1); }
      c.strokeStyle = "#121110"; c.lineWidth = 4; c.strokeRect(cx, py, gw, gh);
      c.strokeStyle = "rgba(251,247,239,.9)"; c.lineWidth = 3; c.strokeRect(cx + 12, py + 12, gw - 24, gh - 24);
      c.beginPath(); c.moveTo(cx + 12, py + gh / 2); c.lineTo(cx + gw - 12, py + gh / 2); c.stroke();
      c.beginPath(); c.arc(cx + gw / 2, py + gh / 2, 40, 0, Math.PI * 2); c.stroke();
      const lay = M.st.qlay[M.pKey + ":" + qi], SL = M.forms[M.fi].slots.map((s, i) => Object.assign({}, s, lay && lay[i] ? lay[i] : {}));
      const asg = M.plan[qi] || {};
      SL.forEach((s, si) => {
        const x = cx + gw * s.x / 100, y = py + gh * s.y / 100, p = M.byId[asg[si]], sc = 1.15;
        c.save(); c.translate(x - 24 * sc, y - 34 * sc); c.scale(sc, sc);
        c.fillStyle = si === 0 ? "#F08A24" : "#FFFFFF"; c.fill(jp); c.lineWidth = 2.4; c.strokeStyle = "#121110"; c.stroke(jp); c.restore();
        c.fillStyle = "#121110"; c.textAlign = "center"; c.textBaseline = "middle";
        c.font = "700 " + ([...s.code].length >= 3 ? 15 : 18) + "px 'Barlow Condensed', 'IBM Plex Sans KR', sans-serif"; c.fillText(s.code, x, y - 8);
        const nm = p ? p.name : "빈자리"; c.font = "700 17px 'IBM Plex Sans KR', sans-serif";
        const tw = c.measureText(nm).width + 18;
        c.fillStyle = "#FBF7EF"; c.strokeStyle = "#121110"; c.lineWidth = 2.5;
        c.beginPath(); if (c.roundRect) c.roundRect(x - tw / 2, y + 16, tw, 26, 13); else c.rect(x - tw / 2, y + 16, tw, 26); c.fill(); c.stroke();
        c.fillStyle = "#121110"; c.fillText(nm, x, y + 29.5); c.textAlign = "left"; c.textBaseline = "top";
      });
    }
    cv.toBlob((blob) => {
      if (!blob) { toast("사진을 만들지 못했어요"); return; }
      if (PV) { pv.photo(blob); return; } // 미리보기는 내려받기가 막혀 있어 화면에 보여준다
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "라인업_" + k.ymd + ".png";
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      toast("사진으로 저장했어요");
    }, "image/png");
  };
}
