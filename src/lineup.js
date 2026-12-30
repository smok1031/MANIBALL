// 라인업 자동 배치 (시안의 규칙 그대로)
// people: [{ id, name, p1, p2, qs:[뛸 수 있는 쿼터], guest }]

export const POS = {
  soccer: ['GK', 'LB', 'CB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'],
  futsal: ['골레이로', '픽소', '아라', '피보'],
};
export const QN = (sport) => (sport === 'futsal' ? 8 : 4);

// 축구: 아마추어에서 많이 쓰는 6개. 자리는 포지션 구역 안에 들어가는 좌표
const D = [['LB', 14, 74], ['CB', 38, 76], ['CB', 62, 76], ['RB', 86, 74]];
const SOCCER = [
  ['4-4-2', D.concat([['LW', 14, 45], ['CM', 38, 47], ['CM', 62, 47], ['RW', 86, 45], ['ST', 38, 14], ['ST', 62, 14]])],
  ['4-2-3-1', D.concat([['CDM', 36, 57], ['CDM', 64, 57], ['LW', 14, 32], ['CAM', 50, 32], ['RW', 86, 32], ['ST', 50, 13]])],
  ['4-3-3', D.concat([['CM', 30, 45], ['CDM', 50, 57], ['CM', 70, 45], ['LW', 14, 16], ['ST', 50, 13], ['RW', 86, 16]])],
  ['4-4-1-1', D.concat([['LW', 14, 47], ['CM', 38, 49], ['CM', 62, 49], ['RW', 86, 47], ['CAM', 50, 31], ['ST', 50, 13]])],
  ['4-1-2-1-2', D.concat([['CDM', 50, 58], ['CM', 32, 46], ['CM', 68, 46], ['CAM', 50, 32], ['ST', 38, 14], ['ST', 62, 14]])],
  ['3-5-2', [['CB', 30, 76], ['CB', 50, 78], ['CB', 70, 76], ['LB', 12, 57], ['CM', 33, 45], ['CDM', 50, 57], ['CM', 67, 45], ['RB', 88, 57], ['ST', 38, 14], ['ST', 62, 14]]],
];
// 풋살: 몇 대 몇마다 포메이션 (골레이로 포함 인원)
const FUTSAL = {
  4: [['2-1', '픽소 픽소 / 피보'], ['1-2', '픽소 / 아라 아라'], ['1-1-1', '픽소 / 아라 / 피보']],
  5: [['1-2-1', '픽소 / 아라 아라 / 피보'], ['2-2', '픽소 픽소 / 피보 피보'], ['3-1', '픽소 아라 아라 / 피보'], ['4-0', '픽소 아라 아라 픽소']],
  6: [['2-1-2', '픽소 픽소 / 아라 / 피보 피보'], ['3-2', '픽소 픽소 픽소 / 피보 피보'], ['2-2-1', '픽소 픽소 / 아라 아라 / 피보']],
};

export function formsFor(sport, size) {
  if (sport === 'futsal') {
    const Y = { '픽소': 70, '아라': 47, '피보': 18 };
    return (FUTSAL[size] || FUTSAL[5]).map(([name, spec]) => {
      const slots = [{ code: '골레이로', x: 50, y: 90 }];
      spec.split(' / ').forEach((l) => {
        const row = l.split(' '), n = row.length, hasFix = row.indexOf('픽소') >= 0;
        row.forEach((code, k) => slots.push({
          code,
          x: n === 1 ? 50 : (n === 2 ? (k ? 68 : 32) : Math.round(14 + k * (72 / (n - 1)))),
          y: code === '아라' && hasFix ? 57 : (code === '피보' && row.indexOf('아라') >= 0 ? 24 : Y[code]),
        }));
      });
      return { name, slots };
    });
  }
  return SOCCER.map(([name, list]) => ({ name, slots: [{ code: 'GK', x: 50, y: 90 }].concat(list.map(([code, x, y]) => ({ code, x, y }))) }));
}

// 경기장 포지션 구역 [이름, 왼쪽, 위, 오른쪽, 아래] 퍼센트. 위가 공격, 아래가 우리 골대
export function zonesFor(sport) {
  return sport === 'futsal'
    ? [['피보', 0, 0, 100, 35], ['아라', 0, 35, 100, 60], ['픽소', 0, 60, 100, 80], ['골레이로', 0, 80, 100, 100]]
    : [['LW', 0, 0, 25, 52], ['ST', 25, 0, 75, 24], ['RW', 75, 0, 100, 52], ['CAM', 25, 24, 75, 38], ['CM', 25, 38, 75, 52], ['LB', 0, 52, 25, 86], ['CDM', 25, 52, 75, 64], ['RB', 75, 52, 100, 86], ['CB', 25, 64, 75, 86], ['GK', 0, 86, 100, 100]];
}
export const gkLine = (sport) => (sport === 'futsal' ? 80 : 86);

// 쿼터마다 자리 배치를 만든다. 고정한 자리는 먼저 채우고, 나머지는 적게 뛴 사람부터
// 최소 쿼터 보장: 자리가 모자라면 모두 m쿼터씩 뛸 자리가 있는 가장 큰 m까지만 (늦참은 뛸 수 있는 쿼터 수까지만)
export function effMin(people, forms, fi, Q, minQ) {
  const seats = forms[fi].slots.length * Q;
  let m = Math.min(minQ || 0, Q);
  while (m > 0 && people.reduce((n, p) => n + Math.min(m, p.qs.length), 0) > seats) m--;
  return m;
}

export function build(people, forms, fi, Q, seed, pins, minQ) {
  const slots = forms[fi].slots, played = {}, cnt = {}, plan = [];
  pins = pins || {};
  people.forEach((p, i) => { played[p.id] = ((i * 7 + seed * 3) % 5) / 10; cnt[p.id] = 0; });
  const need = (p) => Math.max(0, Math.min(minQ || 0, p.qs.length) - cnt[p.id]);
  const gkCode = slots[0].code;
  for (let q = 1; q <= Q; q++) {
    const asg = {}, fixed = new Set();
    slots.forEach((s, si) => {
      const id = pins[(q - 1) + '_' + si];
      if (id != null && people.some((p) => String(p.id) === String(id) && p.qs.includes(q))) { asg[si] = id; fixed.add(String(id)); }
    });
    const here = people.filter((p) => p.qs.includes(q) && !fixed.has(String(p.id)));
    const gk = asg[0] != null ? null : here.filter((p) => p.p1 === gkCode).sort((a, b) => played[a.id] - played[b.id])[0];
    // 적게 뛴 사람 먼저. 뒤 쿼터에 뛸 기회가 많이 남은 사람은 지금 쉬어도 되니 조금 뒤로 (늦참, 일찍 가는 사람이 덜 뛰는 걸 막아요)
    const later = (p) => p.qs.filter((x) => x > q).length / 2;
    // 최소 쿼터를 채우려면 지금 꼭 뛰어야 하는 사람(남은 기회가 모자란 사람)을 맨 앞에
    const must = (p) => need(p) > p.qs.filter((x) => x > q).length ? 1 : 0;
    const field = here.filter((p) => p !== gk).sort((a, b) => (must(b) - must(a)) || ((played[a.id] + later(a)) - (played[b.id] + later(b))));
    const on = field.slice(0, slots.length - Object.keys(asg).length - (gk ? 1 : 0));
    if (gk) asg[0] = gk.id;
    const free = on.slice();
    [(p, c) => p.p1 === c, (p, c) => p.p2 === c, () => true].forEach((test) => {
      slots.forEach((s, si) => {
        if ((si === 0 && gk) || asg[si] != null) return;
        const k = free.findIndex((p) => test(p, s.code));
        if (k >= 0) { asg[si] = free[k].id; free.splice(k, 1); }
      });
    });
    Object.values(asg).forEach((id) => { played[id] = (played[id] || 0) + 1; cnt[id] = (cnt[id] || 0) + 1; });
    plan.push(asg);
  }
  return plan;
}

// 포메이션이 참석한 사람들의 1, 2선호와 맞는 정도 (%)
export function fitOf(people, forms, k, Q, minQ) {
  const byId = {}; people.forEach((p) => { byId[p.id] = p; });
  const pl = build(people, forms, k, Q, 0, {}, effMin(people, forms, k, Q, minQ));
  let ok = 0, all = 0;
  pl.forEach((a) => Object.entries(a).forEach(([si, id]) => {
    const c = forms[k].slots[si].code, p = byId[id]; all++;
    if (p && (p.p1 === c || p.p2 === c)) ok++;
  }));
  return all ? Math.round(ok * 100 / all) : 0;
}

export const JERSEY = 'M13 3 H19 C20 6 22 7 24 7 C26 7 28 6 29 3 H35 L46 12 L40 19 L37 17 V41 H11 V17 L8 19 L2 12 Z';
