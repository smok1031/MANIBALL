// 경기장 구역 끌기 (2026-12-02 시안, 피파처럼): 유니폼을 끌어 구역 선을 넘기면 포지션이 바뀐다
// 경기장 칸: data-zcourt="이름". 끌 수 있는 것: data-zdrag="열쇠" (경기장 칸 안, position:absolute, left/top 퍼센트)
// 쓰는 쪽은 zoneCourt(이름, { zoneAt(x, y), drop(열쇠, x, y), tap(열쇠), clamp(열쇠, x, y) })로 동작을 알려 준다. x, y는 경기장 안 퍼센트
import { S } from "./main.js";

const REG = {};
export const zoneCourt = (name, h) => { REG[name] = h; };
// [이름, 왼쪽, 위, 오른쪽, 아래] 퍼센트. 위가 공격, 아래가 우리 골대
export const ZONES = {
  futsal: [["피보", 0, 0, 100, 35], ["아라", 0, 35, 100, 60], ["픽소", 0, 60, 100, 80], ["골레이로", 0, 80, 100, 100]],
  soccer: [["LW", 0, 0, 25, 52], ["ST", 25, 0, 75, 24], ["RW", 75, 0, 100, 52], ["CAM", 25, 24, 75, 38], ["CM", 25, 38, 75, 52], ["LB", 0, 52, 25, 86], ["CDM", 25, 52, 75, 64], ["RB", 75, 52, 100, 86], ["LCB", 25, 64, 41, 86], ["CB", 41, 64, 59, 86], ["RCB", 59, 64, 75, 86], ["GK", 0, 86, 100, 100]],
};
export const zoneOf = (zs, x, y) => (zs.find(z => x >= z[1] && x < z[3] && y >= z[2] && y < z[4]) || zs[zs.length - 1])[0];

let D = null; // 끄는 중: { el, court, name, key, sx, sy, moved, x, y }
const pct = (court, ev) => { const r = court.getBoundingClientRect(); return [Math.max(3, Math.min(97, (ev.clientX - r.left) / r.width * 100)), Math.max(3, Math.min(97, (ev.clientY - r.top) / r.height * 100))]; };
function hover(lbl) { if (!D) return; D.court.querySelectorAll("[data-zone]").forEach(z => z.classList.toggle("zhot", z.dataset.zone === lbl)); }
document.addEventListener("pointerdown", ev => {
  const el = ev.target.closest && ev.target.closest("[data-zdrag]"); if (!el || ev.button > 0) return;
  const court = el.closest("[data-zcourt]"); if (!court || !REG[court.dataset.zcourt]) return;
  ev.preventDefault();
  D = { el, court, name: court.dataset.zcourt, key: el.dataset.zdrag, sx: ev.clientX, sy: ev.clientY, moved: false, x: 0, y: 0, id: ev.pointerId };
  try { el.setPointerCapture(ev.pointerId); } catch (e) { /* 지원 안 함 */ }
  S.freezeUntil = Date.now() + 60000; // 끄는 동안은 다시 그리지 않는다 (실시간 갱신이 와도 끝나고 그린다)
});
document.addEventListener("pointermove", ev => {
  if (!D || ev.pointerId !== D.id) return;
  if (!D.moved && Math.hypot(ev.clientX - D.sx, ev.clientY - D.sy) < 6) return;
  if (!D.moved) { D.moved = true; D.el.classList.add("zdragging"); D.court.classList.add("zon"); }
  const h = REG[D.name]; let [x, y] = pct(D.court, ev); if (h.clamp) [x, y] = h.clamp(D.key, x, y);
  D.x = x; D.y = y; D.el.style.left = x + "%"; D.el.style.top = y + "%";
  const lbl = h.zoneAt(x, y); hover(lbl); if (h.live) h.live(D.el, D.key, lbl, x, y);
}, { passive: true });
let lastDrag = 0;
function end(ev, cancel) {
  if (!D || (ev && ev.pointerId !== D.id)) return;
  const d = D; D = null; S.freezeUntil = 0;
  d.el.classList.remove("zdragging"); d.court.classList.remove("zon");
  const h = REG[d.name];
  if (!d.moved) return; // 그냥 누른 것: 뒤따르는 click이 원래 동작을 한다
  lastDrag = Date.now();
  if (cancel) return h.drop(d.key, null, null);
  h.drop(d.key, d.x, d.y);
}
document.addEventListener("pointerup", ev => end(ev, false));
document.addEventListener("pointercancel", ev => end(ev, true));
// 손가락을 놓친 경우(창 밖, 화면 전환): 끄는 것을 취소하고 다시 그린다 (멈춰 있지 않게)
document.addEventListener("lostpointercapture", ev => { if (D && ev.pointerId === D.id) setTimeout(() => end(ev, true), 0); }, true);
window.addEventListener("blur", () => { if (D) end(null, true); });
// 끌고 난 뒤 따라오는 click은 버린다. 그냥 누른 것은: data-act가 있으면 원래 동작, 없으면 tap
document.addEventListener("click", ev => {
  const el = ev.target.closest && ev.target.closest("[data-zdrag]"); if (!el) return;
  if (Date.now() - lastDrag < 500) { ev.stopPropagation(); ev.preventDefault(); return; }
  if (el.dataset.act) return;
  const court = el.closest("[data-zcourt]"); const h = court && REG[court.dataset.zcourt];
  if (h && h.tap) { ev.stopPropagation(); ev.preventDefault(); h.tap(el.dataset.zdrag); }
}, true);
// 키보드: 버튼이 아닌 유니폼(span)은 Enter나 스페이스로 누른다
document.addEventListener("keydown", ev => {
  if (ev.key !== "Enter" && ev.key !== " ") return;
  const el = ev.target.closest && ev.target.closest("[data-zdrag]"); if (!el || el.tagName === "BUTTON") return;
  ev.preventDefault(); el.click();
});
// 유니폼 (시안 모양). fill: 검정 또는 흰색, label: 안에 쓸 포지션
export const JERSEY = (fill, label, ink, light) => {
  const u = [...String(label)].reduce((a, c) => a + (/[가-힣]/.test(c) ? 0.95 : 0.74), 0) || 1;
  return `<span style="position:relative;display:block;width:56px;height:52px"><svg viewBox="-2 -2 52 48" aria-hidden="true" style="display:block;width:100%;height:100%;overflow:visible"><path d="M13 3 H19 C20 6 22 7 24 7 C26 7 28 6 29 3 H35 L46 12 L40 19 L37 17 V41 H11 V17 L8 19 L2 12 Z" fill="${fill}" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"></path></svg><span class="zjl" style="position:absolute;left:0;right:0;top:0;height:100%;box-sizing:border-box;padding-top:13px;display:flex;align-items:center;justify-content:center;white-space:nowrap;pointer-events:none;color:${light};font:700 ${Math.max(9, Math.min(15, Math.floor(30 / u)))}px 'Barlow Condensed','IBM Plex Sans KR',sans-serif;line-height:1">${label}</span></span>`;
};
