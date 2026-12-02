// 예시 자료용 라인업: 앱의 자동 배치(lineup-core.js)를 그대로 쓴다. 표준 입력 JSON [{players, formation, qn}] -> 표준 출력 [{q}]
import { planLineup } from "../../v2/team/lineup-core.js";
let s = ""; process.stdin.on("data", d => { s += d; }); process.stdin.on("end", () => {
  let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const jobs = JSON.parse(s);
  process.stdout.write(JSON.stringify(jobs.map(j => { const r = planLineup(j.players, j.formation, j.qn, rand, []); const q = {}; Object.entries(r.q).forEach(([k, row]) => { q[k] = {}; Object.entries(row).forEach(([i, u]) => { q[k][String(i)] = u; }); }); return { q }; })));
});
