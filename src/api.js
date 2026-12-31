// 서버와 주고받기. 화면 코드는 여기 함수만 쓴다
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

let sb = null;
export let mock = null;
export async function init() {
  if (import.meta.env.MODE === "mock" || import.meta.env.MODE === "preview") { mock = (await import("./mock.js")).default; return; }
  sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
}
const chk = ({ data, error }) => { if (error) throw error; return data; };
const apply = (q, eqs) => { Object.entries(eqs || {}).forEach(([k, v]) => { q = Array.isArray(v) ? q.in(k, v) : q.eq(k, v); }); return q; };

export async function session() { if (mock) return mock.session(); return (await sb.auth.getSession()).data.session; }
export async function signInWithIdToken(o) { if (mock) return; return chk(await sb.auth.signInWithIdToken(o)); }
export async function signOut() { if (mock) return mock.signOut(); await sb.auth.signOut(); }
export async function sel(table, eqs, cols) { if (mock) return mock.sel(table, eqs); return chk(await apply(sb.from(table).select(cols || "*"), eqs)); }
export async function ins(table, row) { if (mock) return mock.ins(table, row); return chk(await sb.from(table).insert(row).select()); }
export async function upd(table, patch, eqs) { if (mock) return mock.upd(table, patch, eqs); return chk(await apply(sb.from(table).update(patch), eqs).select()); }
export async function ups(table, row, onConflict) { if (mock) return mock.ups(table, row, onConflict); return chk(await sb.from(table).upsert(row, { onConflict }).select()); }
export async function del(table, eqs) { if (mock) return mock.del(table, eqs); return chk(await apply(sb.from(table).delete(), eqs)); }
// 지운 줄을 돌려받는다 (다른 운영진이 먼저 처리했는지 알 때)
export async function delRows(table, eqs) { if (mock) return mock.del(table, eqs); return chk(await apply(sb.from(table).delete(), eqs).select()); }
export async function rpc(name, args) { if (mock) return mock.rpc(name, args); return chk(await sb.rpc(name, args)); }
