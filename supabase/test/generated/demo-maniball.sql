-- 테스트 사이트 전용: 로그인 없이 체험하기 (운영에는 넣지 않는다)
-- 카카오 로그인 없이 들어온 사람(Supabase 익명 로그인)마다 자기만의 체험 팀(체험 FC)을 만들어 준다.
-- 체험 팀은 실제 팀(TEST FC)을 복사하지 않는다: 가짜 팀원만 있는 체험 원본 묶음(demo_pack 'team')으로 만든다 (2026-11-26).
--   그래서 실제 계정은 체험 팀에 들어가지 않는다. 묶음의 날짜는 {{...}} 표라서 체험을 시작하는 날 기준으로 앞뒤가 맞게 바뀐다.
-- 체험하는 사람은 그 팀의 운영진이라 팀원과 운영진 기능을 모두 써 볼 수 있다. 다른 사람의 체험 팀은 건드리지 못한다.
-- 다른 팀(강북 FC, 노을 FC, 번개 FC)의 매칭 글과 용병 구인 글은 모두가 함께 보는 예시라서, 글의 일정이 다 지나가면 새 날짜로 다시 만든다.
-- 체험 팀은 만든 지 하루가 지나면 지운다. 묶음은 seed_demo.py 로 만든 demo_pack.sql 로 넣는다.
-- 2026-12-02: 체험하는 사람이 축구팀 5개(체험 FC 포함), 풋살팀 3개에 들어간다(teams). 운영진인 팀은 구인, 매칭 글과 받은 신청이 있고,
--   체험하는 사람마다 내 용병 신청 기록용 팀 2개(mine, 글은 닫힘)를 따로 만든다. 다른 팀(world)은 축구 3, 풋살 2.

create table if not exists maniball.demo_teams (
  team_id uuid primary key references maniball.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists demo_teams_user_idx on maniball.demo_teams(user_id);
alter table maniball.demo_teams add column if not exists main boolean not null default false;
alter table maniball.demo_teams enable row level security;
revoke all on maniball.demo_teams from public, anon, authenticated;

create table if not exists maniball.demo_pack (
  k text primary key check (k in ('team', 'teams', 'world', 'mine')),
  pack jsonb not null,
  refreshed_on date
);
alter table maniball.demo_pack enable row level security;
revoke all on maniball.demo_pack from public, anon, authenticated;
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'maniball.demo_pack'::regclass and contype = 'c' loop execute format('alter table maniball.demo_pack drop constraint %I', c); end loop;
  alter table maniball.demo_pack add constraint demo_pack_k_ok check (k in ('team', 'teams', 'world', 'mine'));
end $$;

-- {{...}} 표를 오늘 날짜 기준으로 바꾼다 (seed_coherent.py의 resolve와 같다)
create or replace function maniball.demo_resolve(p text, me uuid) returns text
language plpgsql stable set search_path = maniball as $$
declare m text[]; v text; n int; kn timestamp := now() at time zone 'Asia/Seoul'; o text := replace(p, '{{me}}', coalesce(me::text, ''));
begin
  for m in select distinct x from regexp_matches(o, '\{\{(d|D|h|t|m|T):(-?\d+)(?::(\d\d:\d\d))?\}\}', 'g') as x loop
    n := m[2]::int;
    v := case m[1]
      when 'd' then to_char(kn::date + n, 'YYYY-MM-DD')
      when 'D' then to_char(kn + make_interval(hours => n), 'YYYY-MM-DD')
      when 'h' then to_char(kn + make_interval(hours => n), 'HH24":00"')
      when 't' then to_char((now() + make_interval(mins => n)) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS".000Z"')
      when 'm' then to_char(date_trunc('month', kn) + make_interval(months => n), 'YYYY-MM')
      when 'T' then to_char(((kn::date + n) + m[3]::time) at time zone 'Asia/Seoul' at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS".000Z"') end;
    o := replace(o, '{{' || m[1] || ':' || m[2] || coalesce(':' || m[3], '') || '}}', v);
  end loop;
  return o;
end $$;
revoke all on function maniball.demo_resolve(text, uuid) from public, anon, authenticated;

-- 신청 id: 체험 팀마다 정해진다. 묶음의 {{app:KEY}} 는 신청 id, {{appx:KEY}} 는 그 용병의 출석 열쇠('x' + 하이픈 없는 id)
create or replace function maniball.demo_app_id(t uuid, k text) returns uuid language sql immutable set search_path = maniball, public as $$ select md5(t::text || ':' || k)::uuid $$;
revoke all on function maniball.demo_app_id(uuid, text) from public, anon, authenticated;
create or replace function maniball.demo_apps(p text, t uuid) returns text
language plpgsql immutable set search_path = maniball as $$
declare m text[]; o text := p;
begin
  for m in select distinct x from regexp_matches(o, '\{\{app(x?):([A-Za-z0-9]+)\}\}', 'g') as x loop
    o := replace(o, '{{app' || m[1] || ':' || m[2] || '}}', case when m[1] = 'x' then 'x' || md5(t::text || ':' || m[2]) else maniball.demo_app_id(t, m[2])::text end);
  end loop;
  return o;
end $$;
revoke all on function maniball.demo_apps(text, uuid) from public, anon, authenticated;

-- 글과 신청 넣기 (체험 팀, 내 기록 팀). 신청 시각은 글보다 뒤, 정한 시각은 신청보다 뒤
create or replace function maniball.demo_posts(tid uuid, own uuid, posts jsonb) returns void
language plpgsql security definer set search_path = maniball as $$
declare ps jsonb; a jsonb; pid uuid; n int := 0;
begin
  for ps in select * from jsonb_array_elements(coalesce(posts, '[]'::jsonb)) loop
    insert into maniball.xposts (kind, team_id, event_id, created_by, field, kit, slots, memo, state, fee_mode, fee_total, fee_self, pay_amt, created_at)
    values (ps ->> 'kind', tid, ps ->> 'event', own, coalesce(ps ->> 'field', 'yes'), coalesce(ps ->> 'kit', ''), coalesce(ps -> 'slots', '[]'::jsonb), coalesce(ps ->> 'memo', ''),
      coalesce(ps ->> 'state', 'open'), coalesce(ps ->> 'fee_mode', 'split'), (ps ->> 'fee_total')::int, true, (ps ->> 'pay_amt')::int, now() - interval '2 days')
    returning id into pid;
    for a in select * from jsonb_array_elements(coalesce(ps -> 'apps', '[]'::jsonb)) loop
      n := n + 1;
      insert into maniball.xapps (id, post_id, kind, from_team, from_event, user_id, name, sub, pos, memo, status, fee, pay_due, paid_at, acct, created_at, decided_at)
      values (maniball.demo_app_id(tid, a ->> 'key'), pid, a ->> 'kind', (a ->> 'from_team')::uuid, a ->> 'from_event', (a ->> 'user')::uuid, left(coalesce(a ->> 'name', ''), 30),
        left(coalesce(a ->> 'sub', ''), 80), coalesce(a ->> 'pos', ''), coalesce(a ->> 'memo', ''), a ->> 'status', (a ->> 'fee')::int, (a ->> 'due')::timestamptz, (a ->> 'paid')::timestamptz,
        coalesce(a ->> 'acct', ''), now() - interval '1 day' - make_interval(mins => n * 37), case when a ->> 'status' = 'pending' then null else now() - interval '20 hours' end);
      if jsonb_typeof(a -> 'rated') = 'object' then
        insert into maniball.xtrates (team_id, event_id, user_id, manner, prep, same, good)
        values (tid, ps ->> 'event', (a ->> 'user')::uuid, (a -> 'rated' ->> 'manner')::int, (a -> 'rated' ->> 'prep')::int, coalesce(a -> 'rated' ->> 'same', ''),
          coalesce((select array_agg(v) from jsonb_array_elements_text(a -> 'rated' -> 'good') v), '{}')) on conflict do nothing;
      end if;
    end loop;
  end loop;
end $$;
revoke all on function maniball.demo_posts(uuid, uuid, jsonb) from public, anon, authenticated;

-- 다른 팀 예시 (모두가 함께 본다): 글의 일정이 내일 안으로 다 지나가거나 묶음이 바뀌면 새 날짜로 다시 만든다
create or replace function maniball.demo_world_refresh() returns void
language plpgsql security definer set search_path = maniball as $$
declare w jsonb; t jsonb; tid uuid; own uuid; ps jsonb; r jsonb; ids uuid[];
  c1 text := current_setting('request.jwt.claims', true); c2 text := current_setting('request.jwt.claim.sub', true);
begin
  select pack into w from maniball.demo_pack where k = 'world';
  if w is null then return; end if;
  select array_agg((x ->> 'team')::uuid) into ids from jsonb_array_elements(w) x;
  if (select refreshed_on from maniball.demo_pack where k = 'world') is not null
     and exists (select 1 from maniball.xposts p join maniball.docs d on d.team_id = p.team_id and d.coll = 'events' and d.id = p.event_id
             where p.team_id = any(ids) and p.state = 'open'
               and coalesce(d.data ->> 'date', '') ~ '^\d{4}-\d{2}-\d{2}$' and (d.data ->> 'date')::date > (now() at time zone 'Asia/Seoul')::date + 1) then return; end if;
  w := maniball.demo_resolve(w::text, null)::jsonb;
  perform set_config('request.jwt.claims', '', true); perform set_config('request.jwt.claim.sub', '', true);
  insert into auth.users (id) values ('7e57fc00-0000-4000-8003-000000009001') on conflict (id) do nothing;
  for t in select * from jsonb_array_elements(w) loop
    tid := (t ->> 'team')::uuid; own := (t -> 'members' -> 0 ->> 'u')::uuid;
    insert into auth.users (id) select (m ->> 'u')::uuid from jsonb_array_elements(t -> 'members') m on conflict (id) do nothing;
  end loop;
  for t in select * from jsonb_array_elements(w) loop
    tid := (t ->> 'team')::uuid; own := (t -> 'members' -> 0 ->> 'u')::uuid;
    insert into maniball.teams (id, name, created_by, invite_code) values (tid, t ->> 'name', own, substr(md5(tid::text), 1, 10))
      on conflict (id) do update set name = excluded.name;
    insert into maniball.members (team_id, user_id, role, display_name) select tid, (m ->> 'u')::uuid, m ->> 'role', m ->> 'name' from jsonb_array_elements(t -> 'members') m
      on conflict (team_id, user_id) do update set role = excluded.role, display_name = excluded.display_name;
    delete from maniball.xposts where team_id = tid;
    delete from maniball.xrates where team_id = tid;
    delete from maniball.xtrates where team_id = tid;
    delete from maniball.docs where team_id = tid and coll in ('events', 'rsvp', 'team');
    insert into maniball.docs (team_id, coll, id, data) select tid, d ->> 'c', d ->> 'i', d -> 'x' from jsonb_array_elements(t -> 'docs') d;
    for ps in select * from jsonb_array_elements(t -> 'posts') loop
      insert into maniball.xposts (kind, team_id, event_id, created_by, field, kit, slots, memo, state, fee_mode, fee_total, fee_self, pay_amt)
      values (ps ->> 'kind', tid, ps ->> 'event', own, coalesce(ps ->> 'field', 'yes'), coalesce(ps ->> 'kit', ''), coalesce(ps -> 'slots', '[]'::jsonb), coalesce(ps ->> 'memo', ''), 'open',
        coalesce(ps ->> 'fee_mode', 'split'), (ps ->> 'fee_total')::int, true, (ps ->> 'pay_amt')::int);
    end loop;
    for r in select * from jsonb_array_elements(coalesce(t -> 'rates', '[]'::jsonb)) loop
      insert into maniball.xrates (team_id, event_id, guest_key, user_id, stars, why, rater) values (tid, r ->> 'event', r ->> 'key', (r ->> 'user')::uuid, (r ->> 'stars')::int, '{}', own);
    end loop;
    for r in select * from jsonb_array_elements(coalesce(t -> 'treviews', '[]'::jsonb)) loop
      insert into maniball.xtrates (team_id, event_id, user_id, manner, prep, same, good)
      values (tid, r ->> 'event', (r ->> 'user')::uuid, (r ->> 'manner')::int, (r ->> 'prep')::int, 'same', coalesce((select array_agg(v) from jsonb_array_elements_text(r -> 'good') v), '{}'));
    end loop;
  end loop;
  update maniball.demo_pack set refreshed_on = (now() at time zone 'Asia/Seoul')::date where k = 'world';
  perform set_config('request.jwt.claims', coalesce(c1, ''), true); perform set_config('request.jwt.claim.sub', coalesce(c2, ''), true);
end $$;
revoke all on function maniball.demo_world_refresh() from public, anon, authenticated;

-- 체험 시작: 체험하는 사람이 들어가는 팀(teams)과 내 용병 신청 기록 팀(mine)을 만든다. 첫 팀(체험 FC)으로 들어간다
create or replace function maniball.demo_start() returns uuid
language plpgsql security definer set search_path = maniball as $$
declare
  me uuid := auth.uid(); nid uuid; first uuid; pk jsonb; t jsonb; i int; own uuid; r jsonb; wp uuid; t0 timestamptz := clock_timestamp();
  c1 text := current_setting('request.jwt.claims', true); c2 text := current_setting('request.jwt.claim.sub', true);
begin
  if me is null then raise exception 'login_required' using errcode = '42501'; end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) is not true then raise exception 'demo_only' using errcode = '42501'; end if;
  -- 이미 만든 체험 팀이 있으면 그 팀(체험 FC)으로
  select d.team_id into nid from maniball.demo_teams d where d.user_id = me and d.main and exists (select 1 from maniball.members m where m.team_id = d.team_id and m.user_id = me)
    order by d.created_at desc limit 1;
  if nid is not null then return nid; end if;
  perform maniball.demo_world_refresh();
  select pack into pk from maniball.demo_pack where k = 'teams';
  if pk is null then raise exception 'no_template'; end if;
  pk := maniball.demo_resolve(pk::text, me)::jsonb;
  -- 만드는 일은 사용자 행동이 아니라서 사용자 규칙 검사(트리거)를 건너뛰게 이 요청의 로그인 정보를 비운다 (이 함수 안에서만)
  perform set_config('request.jwt.claims', '', true); perform set_config('request.jwt.claim.sub', '', true);
  -- 예전 체험(팀 1개 시절)이 남아 있으면 지우고 새로 만든다
  delete from maniball.teams where id in (select team_id from maniball.demo_teams where user_id = me);
  delete from maniball.xapps where user_id = me;
  i := 0;
  for t in select * from jsonb_array_elements(pk) loop
    i := i + 1; nid := gen_random_uuid(); if i = 1 then first := nid; end if;
    t := maniball.demo_apps(t::text, nid)::jsonb;
    own := coalesce((select (m ->> 'u')::uuid from jsonb_array_elements(t -> 'members') m where m ->> 'role' = 'owner' limit 1), me);
    insert into auth.users (id) select (m ->> 'u')::uuid from jsonb_array_elements(t -> 'members') m where (m ->> 'u')::uuid <> me on conflict (id) do nothing;
    insert into maniball.teams (id, name, created_by, invite_code) values (nid, coalesce(t -> 'settings' ->> 'teamName', '체험 FC'), own, substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
    insert into maniball.members (team_id, user_id, role, display_name) select nid, (m ->> 'u')::uuid, m ->> 'role', m ->> 'name' from jsonb_array_elements(t -> 'members') m;
    insert into maniball.demo_teams (team_id, user_id, main) values (nid, me, i = 1);
    insert into maniball.docs (team_id, coll, id, data) values (nid, 'team', 'settings', t -> 'settings');
    insert into maniball.docs (team_id, coll, id, data) select nid, d ->> 'c', d ->> 'i', d -> 'x' from jsonb_array_elements(t -> 'docs') d;
    insert into maniball.chat (team_id, room, user_id, name, body, kind, created_at)
      select nid, c ->> 'room', (c ->> 'u')::uuid, c ->> 'name', coalesce(c ->> 'body', ''), nullif(c ->> 'kind', ''), (c ->> 'at')::timestamptz from jsonb_array_elements(coalesce(t -> 'chat', '[]'::jsonb)) c;
    perform maniball.demo_posts(nid, own, t -> 'posts');
    for r in select * from jsonb_array_elements(coalesce(t -> 'treviews', '[]'::jsonb)) loop
      insert into maniball.xtrates (team_id, event_id, user_id, manner, prep, same, good)
      values (nid, r ->> 'event', (r ->> 'user')::uuid, (r ->> 'manner')::int, (r ->> 'prep')::int, 'same', coalesce((select array_agg(v) from jsonb_array_elements_text(r -> 'good') v), '{}'));
    end loop;
  end loop;
  -- 내 용병 신청 기록 (이 사람에게만 있는 팀, 글은 닫혀 있어 다른 사람 목록에 안 나온다)
  select pack into pk from maniball.demo_pack where k = 'mine';
  if pk is not null then
    pk := maniball.demo_resolve(pk::text, me)::jsonb;
    for t in select * from jsonb_array_elements(pk -> 'teams') loop
      nid := gen_random_uuid(); t := maniball.demo_apps(t::text, nid)::jsonb; own := (t -> 'members' -> 0 ->> 'u')::uuid;
      insert into auth.users (id) select (m ->> 'u')::uuid from jsonb_array_elements(t -> 'members') m on conflict (id) do nothing;
      insert into maniball.teams (id, name, created_by, invite_code) values (nid, t ->> 'name', own, substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
      insert into maniball.members (team_id, user_id, role, display_name) select nid, (m ->> 'u')::uuid, m ->> 'role', m ->> 'name' from jsonb_array_elements(t -> 'members') m;
      insert into maniball.demo_teams (team_id, user_id, main) values (nid, me, false);
      insert into maniball.docs (team_id, coll, id, data) select nid, d ->> 'c', d ->> 'i', d -> 'x' from jsonb_array_elements(t -> 'docs') d;
      perform maniball.demo_posts(nid, own, t -> 'posts');
    end loop;
    -- 다른 팀 공유 구인 글에 낸 기다리는 신청
    select p.id into wp from maniball.xposts p where p.team_id = (pk -> 'pending' ->> 'team')::uuid and p.kind = 'hire' and p.event_id = pk -> 'pending' ->> 'event' and p.state = 'open';
    if wp is not null then
      insert into maniball.xapps (post_id, kind, user_id, name, sub, pos, memo, status, created_at)
      values (wp, 'hire', me, '체험운영진', '체험 FC 팀원, CM', pk -> 'pending' ->> 'pos', pk -> 'pending' ->> 'memo', 'pending', now() - interval '3 hours') on conflict do nothing;
    end if;
  end if;
  -- 만드는 동안 생긴 알림은 보내지 않는다
  delete from maniball.push_outbox where created_at >= t0 and (team_id in (select team_id from maniball.demo_teams where user_id = me) or team_id = any(select (x ->> 'team')::uuid from jsonb_array_elements(coalesce((select pack from maniball.demo_pack where k = 'world'), '[]'::jsonb)) x));
  perform set_config('request.jwt.claims', coalesce(c1, ''), true); perform set_config('request.jwt.claim.sub', coalesce(c2, ''), true);
  return first;
end $$;
revoke all on function maniball.demo_start() from public, anon;
grant execute on function maniball.demo_start() to authenticated;

-- 하루 지난 체험 팀 지우기 (매시간). 그 사람이 다른 팀 글에 낸 신청도 같이 지운다
create or replace function maniball.demo_cleanup() returns int
language plpgsql security definer set search_path = maniball as $$
declare n int; us uuid[];
begin
  select array_agg(distinct user_id) into us from maniball.demo_teams where created_at < now() - interval '1 day';
  if us is null then return 0; end if;
  delete from maniball.xapps where user_id = any(us);
  with d as (delete from maniball.teams where id in (select team_id from maniball.demo_teams where user_id = any(us)) returning 1)
  select count(*) into n from d;
  return n;
end $$;
revoke all on function maniball.demo_cleanup() from public, anon, authenticated;
do $$ begin
  if to_regnamespace('cron') is not null then perform cron.schedule('mb-demo-cleanup', '17 * * * *', 'select maniball.demo_cleanup()'); end if;
end $$;
