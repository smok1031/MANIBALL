// 로컬 테스트와 미리보기용 가짜 서버 (vite --mode mock, preview 에서만 쓴다, 실제 사이트 묶음에는 들어가지 않는다)
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
let rs = 7; const rnd = () => { rs = (rs * 16807) % 2147483647; return rs / 2147483647; };
const tok = () => Array.from({ length: 22 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'[Math.floor(rnd() * 57)]).join('');
const ME = 'u-me';
const T = { teams: [], admins: [], join_requests: [], players: [], events: [], attendance: [], guests: [], player_requests: [], lineups: [], goals: [], link_blocks: [], link_hits: [] };
let signed = !/[?&]out\b/.test(location.search);
const now = Date.now(), day = 86400000;
const kst = (d, hm) => new Date(new Date(now + d * day).toISOString().slice(0, 10) + 'T' + hm + ':00+09:00').toISOString();

function seed() {
  const fc = { id: 't-fc', name: 'TEST FC', sport: 'soccer', color: '#7CA4F0', min_q: 3, invite_token: 'INVfc' + tok(), created_at: new Date(now - 90 * day).toISOString() };
  const fs = { id: 't-fs', name: 'TEST FS', sport: 'futsal', color: '#69BA7C', invite_token: 'INVfs' + tok(), created_at: new Date(now - 90 * day).toISOString() };
  T.teams.push(fc, fs, { id: 't-x', name: '남의 FC', sport: 'soccer', color: '#F7C6CF', invite_token: 'INVxxOTHERTEAMTOKEN00', created_at: new Date(now - 9 * day).toISOString() });
  T.admins.push({ team_id: 't-x', user_id: 'u-9', name: '남궁민', role: 'owner' });
  T.admins.push({ team_id: 't-fc', user_id: ME, name: '정현우', role: 'owner' }, { team_id: 't-fc', user_id: 'u-2', name: '김태호', role: 'admin' }, { team_id: 't-fc', user_id: 'u-3', name: '이상훈', role: 'admin' }, { team_id: 't-fs', user_id: ME, name: '정현우', role: 'owner' });
  T.join_requests.push({ team_id: 't-fc', user_id: 'u-4', name: '정다운', message: '수요일 풋살 같이 하는 정다운입니다', created_at: new Date(now - day).toISOString() });
  const S = [[1, '최성호', 'GK', ''], [2, '서동현', 'RB', 'CB'], [3, '윤재민', 'CB', 'LB'], [4, '김도현', 'CAM', 'ST'], [5, '강태윤', 'LB', 'LW'], [6, '임하준', 'CDM', 'CM'], [7, '이준호', 'LW', 'CAM'], [8, '한지훈', 'CM', 'CAM'], [9, '박민수', 'ST', 'CAM'], [10, '오세진', 'RW', 'ST'], [11, '송현수', 'CM', 'CDM'], [12, '신유찬', 'CB', 'CDM'], [13, '류진우', 'LW', 'RW'], [14, '백승민', 'ST', 'LW'], [15, '노태경', 'RB', 'RW'], [16, '권민재', 'GK', 'CB']];
  const F = [[1, '최성호', '골레이로', ''], [2, '서동현', '픽소', '아라'], [3, '윤재민', '픽소', ''], [4, '김도현', '아라', '피보'], [5, '강태윤', '아라', '픽소'], [6, '임하준', '피보', '아라'], [7, '이준호', '아라', ''], [8, '한지훈', '피보', ''], [9, '박민수', '아라', '피보'], [10, '오세진', '픽소', '아라'], [11, '송현수', '아라', ''], [12, '권민재', '골레이로', '픽소']];
  S.forEach(([n, nm, a, b]) => T.players.push({ id: 'pc' + n, team_id: 't-fc', num: n, name: nm, p1: a, p2: b, removed_at: null }));
  F.forEach(([n, nm, a, b]) => T.players.push({ id: 'pf' + n, team_id: 't-fs', num: n, name: nm, p1: a, p2: b, removed_at: null }));
  const ev = (id, team, d, hm, kind, opp, place, extra) => T.events.push(Object.assign({ id, team_id: team, kind, opponent: opp, starts_at: kst(d, hm), place, link_token: tok(), link_open: true, close_mode: 'start', close_at: null, score_us: 0, score_them: 0, created_at: new Date().toISOString() }, extra || {}));
  ev('e1', 't-fc', 4, '20:00', 'match', '노을 FC', '상암 보조구장');
  ev('e2', 't-fc', 11, '19:00', 'inner', '', '난지 풋살장', { link_open: false });
  ev('e0', 't-fc', -3, '20:00', 'match', '마포 유나이티드', '상암 보조구장', { score_us: 3, score_them: 2 });
  ev('e00', 't-fc', -10, '20:00', 'inner', '', '난지 풋살장', { score_us: 5, score_them: 5 });
  ev('f1', 't-fs', 4, '20:00', 'match', '노을 FC', '상암 보조구장');
  const st = { 1: 'yes', 2: 'yes', 3: 'yes', 4: 'yes', 5: 'yes', 6: 'yes', 7: 'yes', 8: 'yes', 9: 'yes', 10: 'late', 11: 'yes', 12: 'late', 13: 'no', 14: 'no' };
  Object.entries(st).forEach(([n, s]) => T.attendance.push({ event_id: 'e1', player_id: 'pc' + n, team_id: 't-fc', status: s, quarters: n === '10' ? [1, 2, 3] : n === '12' ? [2, 3, 4] : [] }));
  for (let n = 1; n <= 12; n++) T.attendance.push({ event_id: 'e0', player_id: 'pc' + n, team_id: 't-fc', status: 'yes', quarters: [] });
  for (let n = 1; n <= 9; n++) T.attendance.push({ event_id: 'f1', player_id: 'pf' + n, team_id: 't-fs', status: n === 9 ? 'no' : 'yes', quarters: [] });
  T.guests.push({ id: 'g1', event_id: 'e1', team_id: 't-fc', name: '최민혁', p1: 'LB', p2: '', by_name: '이준호', via_link: true, device_hash: 'd1', created_at: new Date().toISOString() });
  T.guests.push({ id: 'g3', event_id: 'e1', team_id: 't-fc', name: '최민혁', p1: 'CB', p2: 'LB', by_name: '박민수', via_link: true, device_hash: 'd9', hold: true, created_at: new Date(now + 60000).toISOString() }); // 같은 이름, 확인 대기
  T.guests.push({ id: 'g2', event_id: 'f1', team_id: 't-fs', name: '최민혁', p1: '아라', p2: '', by_name: '', via_link: false, device_hash: null, created_at: new Date().toISOString() });
  T.player_requests.push({ id: 'r1', team_id: 't-fc', event_id: 'e1', name: '정우진', num: 7, p1: 'ST', p2: 'CAM', device_hash: 'd2', created_at: new Date().toISOString() });
  T.player_requests.push({ id: 'r2', team_id: 't-fc', event_id: 'e1', name: '김태양', num: 21, p1: 'CB', p2: '', device_hash: 'd3', created_at: new Date().toISOString() });
  T.link_blocks.push({ device_hash: 'dx', team_id: 't-fc', event_id: 'e1', removed: 4, created_at: new Date().toISOString() });
  T.teams.find((t) => t.id === 't-fc').link_wiped = 4; // 차단으로 지워진 등록 수
  T.goals.push({ id: 'go1', event_id: 'e0', team_id: 't-fc', quarter: 1, scorer: 'pc9', assist: 'pc4' }, { id: 'go2', event_id: 'e0', team_id: 't-fc', quarter: 2, scorer: 'pc10', assist: '' });
}
seed();
window.__mbmock = T;

const match = (r, eqs) => Object.entries(eqs || {}).every(([k, v]) => Array.isArray(v) ? v.includes(r[k]) : r[k] === v);
const clone = (x) => JSON.parse(JSON.stringify(x));
const DEF = {
  events: () => ({ id: uid(), link_token: tok(), link_open: true, close_mode: 'start', close_at: null, score_us: 0, score_them: 0, opponent: '', place: '', created_at: new Date().toISOString() }),
  players: () => ({ id: uid(), removed_at: null, p2: '' }),
  guests: () => ({ id: uid(), p2: '', by_name: '', via_link: false, device_hash: null, hold: false, created_at: new Date().toISOString() }),
  goals: () => ({ id: uid(), assist: '' }),
  attendance: () => ({ quarters: [] }),
};
function check(table, r) {
  if (table === 'players' && r.removed_at == null && T.players.some((x) => x.id !== r.id && x.team_id === r.team_id && x.num === r.num && x.removed_at == null)) throw { message: 'duplicate key value violates unique constraint "players_num_active"', code: '23505' };
}
const closes = (e) => { const s = new Date(e.starts_at).getTime(); if (e.close_mode === 'hour') return s - 3600000; if (e.close_mode === 'eve') { const d = new Date(s + 9 * 3600000); d.setUTCHours(13, 0, 0, 0); return d.getTime() - day; } if (e.close_mode === 'custom' && e.close_at) return Math.min(new Date(e.close_at).getTime(), s + day); return s; };
const KO = /^[가-힣]{2,10}$/;
const POS = { soccer: ['GK', 'LB', 'CB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'], futsal: ['골레이로', '픽소', '아라', '피보'] };

export default {
  session: () => (signed ? { user: { id: ME } } : null),
  signOut: () => { signed = false; },
  signIn: () => { signed = true; },
  sel: (t, eqs) => clone(T[t].filter((r) => match(r, eqs))),
  ins: (t, row) => { const rows = (Array.isArray(row) ? row : [row]).map((r) => Object.assign((DEF[t] || (() => ({})))(), r)); rows.forEach((r) => { check(t, r); T[t].push(r); }); return clone(rows); },
  upd: (t, patch, eqs) => { const out = []; T[t].forEach((r) => { if (match(r, eqs)) { const n = Object.assign({}, r, patch); check(t, n); Object.assign(r, patch); out.push(r); } }); return clone(out); },
  ups: (t, row, on) => { const keys = on.split(','); const rows = Array.isArray(row) ? row : [row]; return clone(rows.map((r) => { const ex = T[t].find((x) => keys.every((k) => x[k] === r[k])); if (ex) { Object.assign(ex, r); return ex; } const n = Object.assign((DEF[t] || (() => ({})))(), r); T[t].push(n); return n; })); },
  del: (t, eqs) => { const gone = T[t].filter((r) => match(r, eqs)); T[t] = T[t].filter((r) => !match(r, eqs)); window.__mbmock = T; return clone(gone); },
  rpc: (name, a) => {
    if (name === 'create_team') { const id = uid(); T.teams.push({ id, name: a.p_name.trim(), sport: a.p_sport, color: a.p_color, invite_token: tok() }); T.admins.push({ team_id: id, user_id: ME, name: a.p_admin_name, role: 'owner' }); return id; }
    if (name === 'invite_info') { const t = T.teams.find((x) => x.invite_token === a.p_token); return t ? { name: t.name, sport: t.sport, color: t.color, admins: T.admins.filter((x) => x.team_id === t.id).length } : null; }
    if (name === 'renew_invite') { const t = T.teams.find((x) => x.id === a.p_team); t.invite_token = tok(); return t.invite_token; }
    if (name === 'join_status') { const t = T.teams.find((x) => x.invite_token === a.p_token); if (!t) return null; return { team: t.id, state: T.admins.some((x) => x.team_id === t.id && x.user_id === ME) ? 'admin' : T.join_requests.some((x) => x.team_id === t.id && x.user_id === ME) ? 'pending' : 'none' }; }
    if (name === 'join_team') { const t = T.teams.find((x) => x.invite_token === a.p_token); if (!KO.test(a.p_name)) throw { message: 'name' }; T.join_requests.push({ team_id: t.id, user_id: ME, name: a.p_name, message: a.p_msg }); return 'pending'; }
    if (name === 'approve_join') { const r = T.join_requests.find((x) => x.team_id === a.p_team && x.user_id === a.p_user); T.admins.push({ team_id: a.p_team, user_id: a.p_user, name: r.name, role: 'admin' }); T.join_requests = T.join_requests.filter((x) => x !== r); return null; }
    if (name === 'link_info' || name === 'link_submit') {
      const e = T.events.find((x) => x.link_token === a.p_token); const dev = 'h' + a.p_device;
      if (!e || !e.link_open || Date.now() >= closes(e) || T.link_blocks.some((b) => b.device_hash === dev)) return { ok: false };
      const t = T.teams.find((x) => x.id === e.team_id);
      if (name === 'link_info') return { ok: true, team: t.name, color: t.color, sport: t.sport, starts_at: e.starts_at };
      T.link_hits.push({ device_hash: dev, at: Date.now() });
      if (T.link_hits.filter((h) => h.device_hash === dev && h.at > Date.now() - 3000).length >= 4 || T.link_hits.filter((h) => h.at > Date.now() - 180000).length >= 5) { const gone = T.guests.concat(T.player_requests).filter((g) => g.device_hash === dev), n = gone.length; gone.forEach((g) => { const x = T.teams.find((y) => y.id === g.team_id); x.link_wiped = (x.link_wiped || 0) + 1; }); T.guests = T.guests.filter((g) => g.device_hash !== dev); T.player_requests = T.player_requests.filter((g) => g.device_hash !== dev); T.link_blocks.push({ device_hash: dev, team_id: e.team_id, event_id: e.id, removed: n }); return { ok: false }; }
      const ok = POS[t.sport]; const nm = (a.p_name || '').trim(); const p2 = a.p_p2 || '';
      if (!KO.test(nm) || !ok.includes(a.p_p1) || (p2 && (!ok.includes(p2) || p2 === a.p_p1))) return { ok: false, bad: true };
      if (a.p_kind === 'guest') { if (a.p_by && !KO.test(a.p_by.trim())) return { ok: false, bad: true }; const by = (a.p_by || '').trim(), here = T.guests.filter((g) => g.event_id === e.id && g.name === nm), hold = here.some((g) => !g.hold), wait = here.filter((g) => g.hold); if (here.some((g) => g.device_hash === dev && (g.hold || (g.p1 === a.p_p1 && g.p2 === p2 && g.by_name === by)))) return { ok: true, dup: true }; if (hold && (wait.length >= 3 || T.guests.filter((g) => g.event_id === e.id && g.hold).length >= 10)) return { ok: false, many: true }; T.guests.push({ id: uid(), event_id: e.id, team_id: e.team_id, name: nm, p1: a.p_p1, p2, by_name: by, via_link: true, device_hash: dev, hold, created_at: new Date().toISOString() }); if (hold) return { ok: true, hold: true }; }
      else if (a.p_kind === 'player') { if (a.p_num == null || a.p_num < 0 || a.p_num > 99) return { ok: false, bad: true }; T.player_requests.push({ id: uid(), team_id: e.team_id, event_id: e.id, name: nm, num: a.p_num, p1: a.p_p1, p2, device_hash: dev, created_at: new Date().toISOString() }); }
      else return { ok: false, bad: true };
      return { ok: true };
    }
    throw { message: 'unknown rpc ' + name };
  },
};
