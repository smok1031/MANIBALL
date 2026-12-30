-- 매니볼 운영진 전용 앱 (2026-12-30)
-- 팀원 계정 없음. 로그인한 사람은 운영진뿐이고, 팀원은 경기마다 만들어지는 등록 링크로만 들어와요 (로그인 없음)
-- 모든 표는 RLS로 막고, 그 팀 운영진만 읽고 쓴다. 등록 링크는 아래 함수 두 개(link_info, link_submit)로만 쓴다

create extension if not exists pgcrypto with schema extensions;

-- 추측할 수 없는 22자 열쇠 (57글자 x 22자리)
create or replace function public.mb_token(n int default 22) returns text
language sql volatile set search_path = public, extensions as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', (get_byte(b, i) % 57) + 1, 1), '')
  from (select extensions.gen_random_bytes(n) as b) x, generate_series(0, n - 1) as i
$$;

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 20),
  sport text not null check (sport in ('soccer', 'futsal')),
  color text not null default '#7CA4F0' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  invite_token text not null unique default public.mb_token(),
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.admins (
  team_id uuid not null references public.teams on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 20),
  role text not null default 'admin' check (role in ('owner', 'admin')),
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

create table public.join_requests (
  team_id uuid not null references public.teams on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (name ~ '^[가-힣]{2,10}$'),
  message text check (message is null or char_length(message) <= 100),
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

-- 선수: 빼도 기록이 남도록 지우지 않고 removed_at만 적는다
create table public.players (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams on delete cascade,
  num int not null check (num between 0 and 99),
  name text not null check (char_length(btrim(name)) between 1 and 20),
  p1 text not null,
  p2 text not null default '',
  removed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index players_num_active on public.players (team_id, num) where removed_at is null;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams on delete cascade,
  kind text not null default 'match' check (kind in ('match', 'inner')),
  opponent text not null default '' check (char_length(opponent) <= 30),
  starts_at timestamptz not null,
  place text not null default '' check (char_length(place) <= 40),
  link_token text not null unique default public.mb_token(),
  link_open boolean not null default true,
  close_mode text not null default 'start' check (close_mode in ('start', 'hour', 'eve', 'custom')),
  close_at timestamptz,
  score_us int not null default 0 check (score_us between 0 and 99),
  score_them int not null default 0 check (score_them between 0 and 99),
  created_at timestamptz not null default now()
);
create index events_team on public.events (team_id, starts_at);

create table public.attendance (
  event_id uuid not null references public.events on delete cascade,
  player_id uuid not null references public.players on delete cascade,
  team_id uuid not null references public.teams on delete cascade,
  status text not null check (status in ('yes', 'late', 'no')),
  quarters int[] not null default '{}',
  primary key (event_id, player_id)
);

create table public.guests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events on delete cascade,
  team_id uuid not null references public.teams on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 20),
  p1 text not null,
  p2 text not null default '',
  by_name text not null default '',
  via_link boolean not null default false,
  device_hash text,
  created_at timestamptz not null default now()
);
create index guests_event on public.guests (event_id);

-- 경기 등록 링크에서 '우리 팀 선수'로 들어온 신청. 운영진이 확인하고 넣어야 선수가 된다
create table public.player_requests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams on delete cascade,
  event_id uuid references public.events on delete set null,
  name text not null check (name ~ '^[가-힣]{2,10}$'),
  num int not null check (num between 0 and 99),
  p1 text not null,
  p2 text not null default '',
  device_hash text,
  created_at timestamptz not null default now()
);

create table public.lineups (
  event_id uuid primary key references public.events on delete cascade,
  team_id uuid not null references public.teams on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events on delete cascade,
  team_id uuid not null references public.teams on delete cascade,
  quarter int not null check (quarter between 1 and 8),
  scorer text not null,
  assist text not null default '',
  created_at timestamptz not null default now()
);

-- 장난 차단: 기기 표식(알아볼 수 없게 바꾼 값)만 남긴다. 영구, 아무도 못 푼다
create table public.link_blocks (
  device_hash text primary key,
  team_id uuid references public.teams on delete set null,
  event_id uuid references public.events on delete set null,
  removed int not null default 0,
  created_at timestamptz not null default now()
);
create table public.link_hits (
  id bigserial primary key,
  device_hash text not null,
  ip_hash text not null,
  event_id uuid,
  at timestamptz not null default now()
);
create index link_hits_dev on public.link_hits (device_hash, at);
create index link_hits_ip on public.link_hits (ip_hash, at);

-- 운영진인지
create or replace function public.mb_is_admin(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where team_id = t and user_id = auth.uid())
$$;

-- 포지션 이름이 그 종목에 맞는지
create or replace function public.mb_pos_ok(sport text, p text) returns boolean
language sql immutable as $$
  select case sport when 'futsal' then p = any (array['골레이로', '픽소', '아라', '피보'])
    else p = any (array['GK', 'LB', 'CB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST']) end
$$;

-- 표끼리 팀이 엇갈리지 않게: 경기, 선수의 팀과 같은 팀으로만 쓴다
create or replace function public.mb_same_team() returns trigger
language plpgsql security definer set search_path = public as $$
declare s text;
begin
  if new.event_id is not null and not exists (select 1 from public.events where id = new.event_id and team_id = new.team_id) then
    raise exception 'team mismatch';
  end if;
  if tg_table_name = 'attendance' then
    if not exists (select 1 from public.players where id = new.player_id and team_id = new.team_id) then raise exception 'team mismatch'; end if;
    if new.status <> 'late' then new.quarters := '{}'; end if;
  end if;
  if tg_table_name in ('guests', 'player_requests') then
    select sport into s from public.teams where id = new.team_id;
    if not public.mb_pos_ok(s, new.p1) or (new.p2 <> '' and (not public.mb_pos_ok(s, new.p2) or new.p2 = new.p1)) then raise exception 'bad position'; end if;
  end if;
  return new;
end $$;
create trigger attendance_team before insert or update on public.attendance for each row execute function public.mb_same_team();
create trigger guests_team before insert or update on public.guests for each row execute function public.mb_same_team();
create trigger requests_team before insert or update on public.player_requests for each row execute function public.mb_same_team();
create trigger lineups_team before insert or update on public.lineups for each row execute function public.mb_same_team();
create trigger goals_team before insert or update on public.goals for each row execute function public.mb_same_team();

create or replace function public.mb_player_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare s text;
begin
  select sport into s from public.teams where id = new.team_id;
  if not public.mb_pos_ok(s, new.p1) or (new.p2 <> '' and (not public.mb_pos_ok(s, new.p2) or new.p2 = new.p1)) then raise exception 'bad position'; end if;
  if tg_op = 'UPDATE' and new.team_id <> old.team_id then raise exception 'team mismatch'; end if;
  return new;
end $$;
create trigger players_check before insert or update on public.players for each row execute function public.mb_player_check();

-- 링크가 닫히는 때
create or replace function public.mb_link_closes(e public.events) returns timestamptz
language sql stable as $$
  select case e.close_mode
    when 'hour' then e.starts_at - interval '1 hour'
    when 'eve' then (((e.starts_at at time zone 'Asia/Seoul')::date - 1) + time '22:00') at time zone 'Asia/Seoul'
    when 'custom' then coalesce(e.close_at, e.starts_at)
    else e.starts_at end
$$;

-- RLS
alter table public.teams enable row level security;
alter table public.admins enable row level security;
alter table public.join_requests enable row level security;
alter table public.players enable row level security;
alter table public.events enable row level security;
alter table public.attendance enable row level security;
alter table public.guests enable row level security;
alter table public.player_requests enable row level security;
alter table public.lineups enable row level security;
alter table public.goals enable row level security;
alter table public.link_blocks enable row level security;
alter table public.link_hits enable row level security;

create policy teams_read on public.teams for select to authenticated using (public.mb_is_admin(id));
create policy teams_edit on public.teams for update to authenticated using (public.mb_is_admin(id)) with check (public.mb_is_admin(id));
create policy admins_read on public.admins for select to authenticated using (public.mb_is_admin(team_id));
create policy admins_remove on public.admins for delete to authenticated using (public.mb_is_admin(team_id) and role <> 'owner');
create policy joinreq_read on public.join_requests for select to authenticated using (public.mb_is_admin(team_id) or user_id = auth.uid());
create policy joinreq_del on public.join_requests for delete to authenticated using (public.mb_is_admin(team_id) or user_id = auth.uid());
create policy players_all on public.players for all to authenticated using (public.mb_is_admin(team_id)) with check (public.mb_is_admin(team_id));
create policy events_all on public.events for all to authenticated using (public.mb_is_admin(team_id)) with check (public.mb_is_admin(team_id));
create policy attendance_all on public.attendance for all to authenticated using (public.mb_is_admin(team_id)) with check (public.mb_is_admin(team_id));
create policy guests_all on public.guests for all to authenticated using (public.mb_is_admin(team_id)) with check (public.mb_is_admin(team_id));
create policy requests_read on public.player_requests for select to authenticated using (public.mb_is_admin(team_id));
create policy requests_del on public.player_requests for delete to authenticated using (public.mb_is_admin(team_id));
create policy lineups_all on public.lineups for all to authenticated using (public.mb_is_admin(team_id)) with check (public.mb_is_admin(team_id));
create policy goals_all on public.goals for all to authenticated using (public.mb_is_admin(team_id)) with check (public.mb_is_admin(team_id));
create policy blocks_read on public.link_blocks for select to authenticated using (public.mb_is_admin(team_id));

-- 권한: 로그인 안 한 사람은 표를 전혀 못 건드린다. 운영진도 바꿀 수 있는 칸만
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant select, update (name, color) on public.teams to authenticated;
grant select, delete on public.admins to authenticated;
grant select, delete on public.join_requests to authenticated;
grant select, insert (team_id, num, name, p1, p2), update (num, name, p1, p2, removed_at) on public.players to authenticated;
grant select, delete, insert (team_id, kind, opponent, starts_at, place, close_mode, close_at),
  update (kind, opponent, starts_at, place, link_open, close_mode, close_at, score_us, score_them) on public.events to authenticated;
grant select, insert, update, delete on public.attendance to authenticated;
grant select, insert (event_id, team_id, name, p1, p2, by_name), delete on public.guests to authenticated;
grant select, delete on public.player_requests to authenticated;
grant select, insert, update, delete on public.lineups to authenticated;
grant select, insert (event_id, team_id, quarter, scorer, assist), delete on public.goals to authenticated;
grant select on public.link_blocks to authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

-- 팀 만들기 (만든 사람이 대표 운영진)
create or replace function public.create_team(p_name text, p_sport text, p_color text, p_admin_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare tid uuid;
begin
  if auth.uid() is null then raise exception 'login'; end if;
  if (select count(*) from public.admins where user_id = auth.uid()) >= 10 then raise exception 'too many'; end if;
  insert into public.teams (name, sport, color, created_by) values (btrim(p_name), p_sport, coalesce(p_color, '#7CA4F0'), auth.uid()) returning id into tid;
  insert into public.admins (team_id, user_id, name, role) values (tid, auth.uid(), btrim(p_admin_name), 'owner');
  return tid;
end $$;

-- 운영진 초대 링크 정보 (그 열쇠를 가진 사람만): 팀 이름, 종목, 색, 운영진 수
create or replace function public.invite_info(p_token text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('name', t.name, 'sport', t.sport, 'color', t.color, 'admins', (select count(*) from public.admins a where a.team_id = t.id))
  from public.teams t where t.invite_token = p_token
$$;

-- 내 신청 상태: none, pending, admin
create or replace function public.join_status(p_token text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('team', t.id, 'state',
    case when exists (select 1 from public.admins a where a.team_id = t.id and a.user_id = auth.uid()) then 'admin'
         when exists (select 1 from public.join_requests r where r.team_id = t.id and r.user_id = auth.uid()) then 'pending'
         else 'none' end)
  from public.teams t where t.invite_token = p_token and auth.uid() is not null
$$;

create or replace function public.join_team(p_token text, p_name text, p_msg text) returns text
language plpgsql security definer set search_path = public as $$
declare tid uuid;
begin
  if auth.uid() is null then raise exception 'login'; end if;
  select id into tid from public.teams where invite_token = p_token;
  if tid is null then raise exception 'no team'; end if;
  if exists (select 1 from public.admins where team_id = tid and user_id = auth.uid()) then return 'admin'; end if;
  if btrim(coalesce(p_name, '')) !~ '^[가-힣]{2,10}$' then raise exception 'name'; end if;
  insert into public.join_requests (team_id, user_id, name, message) values (tid, auth.uid(), btrim(p_name), nullif(left(btrim(coalesce(p_msg, '')), 100), ''))
  on conflict (team_id, user_id) do update set name = excluded.name, message = excluded.message;
  return 'pending';
end $$;

create or replace function public.approve_join(p_team uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  if not public.mb_is_admin(p_team) then raise exception 'not admin'; end if;
  select name into nm from public.join_requests where team_id = p_team and user_id = p_user;
  if nm is null then raise exception 'no request'; end if;
  insert into public.admins (team_id, user_id, name, role) values (p_team, p_user, nm, 'admin') on conflict do nothing;
  delete from public.join_requests where team_id = p_team and user_id = p_user;
end $$;

-- 경기 등록 링크 보기 (로그인 없음). 없거나 닫혔거나 차단된 기기는 모두 같은 답 {ok:false}
create or replace function public.link_info(p_token text, p_device text) returns json
language plpgsql stable security definer set search_path = public, extensions as $$
declare e public.events; t public.teams; dev text;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9]{10,40}$' then return json_build_object('ok', false); end if;
  select * into e from public.events where link_token = p_token;
  if not found or not e.link_open or now() >= public.mb_link_closes(e) then return json_build_object('ok', false); end if;
  if p_device is not null and p_device ~ '^[A-Za-z0-9_-]{16,64}$' then
    dev := encode(extensions.digest('mb-dev:' || p_device, 'sha256'), 'hex');
    if exists (select 1 from public.link_blocks where device_hash = dev) then return json_build_object('ok', false); end if;
  end if;
  select * into t from public.teams where id = e.team_id;
  return json_build_object('ok', true, 'team', t.name, 'color', t.color, 'sport', t.sport, 'starts_at', e.starts_at);
end $$;

-- 경기 등록 링크로 보내기: 용병 한 명만 (선수 등록은 받지 않는다)
-- 같은 기기에서 3초 안에 4번 이상이면 그 기기를 영구 차단하고 그 기기에서 온 등록을 모두 지운다
create or replace function public.link_submit(p_token text, p_device text, p_kind text, p_name text, p_num int, p_p1 text, p_p2 text, p_by text) returns json
language plpgsql volatile security definer set search_path = public, extensions as $$
declare e public.events; s text; dev text; ip text; n int; r1 int; r2 int; nm text; byn text; p2 text;
begin
  if p_device is null or p_device !~ '^[A-Za-z0-9_-]{16,64}$' or p_token is null or p_token !~ '^[A-Za-z0-9]{10,40}$' then return json_build_object('ok', false); end if;
  dev := encode(extensions.digest('mb-dev:' || p_device, 'sha256'), 'hex');
  ip := btrim(split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1));
  ip := encode(extensions.digest('mb-ip:' || ip, 'sha256'), 'hex');
  if exists (select 1 from public.link_blocks where device_hash = dev) then return json_build_object('ok', false); end if;
  select * into e from public.events where link_token = p_token;
  if not found or not e.link_open or now() >= public.mb_link_closes(e) then return json_build_object('ok', false); end if;
  delete from public.link_hits where at < now() - interval '1 day';
  insert into public.link_hits (device_hash, ip_hash, event_id) values (dev, ip, e.id);
  select count(*) into n from public.link_hits where device_hash = dev and at > now() - interval '3 seconds';
  if n >= 4 then
    delete from public.guests where device_hash = dev; get diagnostics r1 = row_count;
    delete from public.player_requests where device_hash = dev; get diagnostics r2 = row_count;
    insert into public.link_blocks (device_hash, team_id, event_id, removed) values (dev, e.team_id, e.id, r1 + r2) on conflict (device_hash) do nothing;
    return json_build_object('ok', false);
  end if;
  -- 같은 곳(IP)에서 10초에 10번 넘게 보내면 잠깐만 막는다 (같은 와이파이 팀원이 오래 막히지 않게)
  select count(*) into n from public.link_hits where ip_hash = ip and at > now() - interval '10 seconds';
  if n > 10 then return json_build_object('ok', false, 'wait', true); end if;
  select sport into s from public.teams where id = e.team_id;
  nm := btrim(coalesce(p_name, '')); byn := btrim(coalesce(p_by, '')); p2 := coalesce(p_p2, '');
  if nm !~ '^[가-힣]{2,10}$' or not public.mb_pos_ok(s, coalesce(p_p1, '')) or (p2 <> '' and (not public.mb_pos_ok(s, p2) or p2 = p_p1)) then
    return json_build_object('ok', false, 'bad', true);
  end if;
  if p_kind = 'guest' then
    if byn <> '' and byn !~ '^[가-힣]{2,10}$' then return json_build_object('ok', false, 'bad', true); end if;
    if (select count(*) from public.guests where event_id = e.id and via_link) >= 30 then return json_build_object('ok', false, 'full', true); end if;
    if not exists (select 1 from public.guests where event_id = e.id and name = nm) then
      insert into public.guests (event_id, team_id, name, p1, p2, by_name, via_link, device_hash) values (e.id, e.team_id, nm, p_p1, p2, byn, true, dev);
    end if;
  else
    return json_build_object('ok', false, 'bad', true);
  end if;
  return json_build_object('ok', true);
end $$;

grant execute on function public.mb_is_admin(uuid) to authenticated;
grant execute on function public.mb_token(int) to authenticated; -- 일정, 팀을 만들 때 열쇠 기본값으로 쓴다
grant execute on function public.create_team(text, text, text, text) to authenticated;
grant execute on function public.invite_info(text) to anon, authenticated;
grant execute on function public.join_status(text) to authenticated;
grant execute on function public.join_team(text, text, text) to authenticated;
grant execute on function public.approve_join(uuid, uuid) to authenticated;
grant execute on function public.link_info(text, text) to anon, authenticated;
grant execute on function public.link_submit(text, text, text, text, int, text, text, text) to anon, authenticated;

-- 앞으로 만드는 표, 함수도 기본으로 막아 둔다
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- Supabase 기본 설정이 새 함수에 anon 실행 권한을 다시 주므로, 다 만든 뒤 한 번 더 막고 필요한 것만 연다
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.mb_is_admin(uuid) to authenticated;
grant execute on function public.mb_token(int) to authenticated;
grant execute on function public.create_team(text, text, text, text) to authenticated;
grant execute on function public.invite_info(text) to anon, authenticated;
grant execute on function public.join_status(text) to authenticated;
grant execute on function public.join_team(text, text, text) to authenticated;
grant execute on function public.approve_join(uuid, uuid) to authenticated;
grant execute on function public.link_info(text, text) to anon, authenticated;
grant execute on function public.link_submit(text, text, text, text, int, text, text, text) to anon, authenticated;
revoke all on all tables in schema public from anon;
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;

-- 추가 제한
alter table public.lineups add constraint lineups_size check (octet_length(data::text) < 200000);
alter table public.events add constraint events_close_at check (close_mode <> 'custom' or close_at is not null);

-- 닫힌 경기 링크는 다시 열 수 없다 (스위치로 닫았거나 닫히는 때가 지났으면 계속 닫힘)
create or replace function public.mb_link_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not old.link_open or now() >= public.mb_link_closes(old) then new.link_open := false; end if;
  return new;
end $$;
create trigger events_link_guard before update on public.events for each row execute function public.mb_link_guard();
revoke execute on function public.mb_link_guard() from public, anon, authenticated;

-- 최소 쿼터 보장 (2026-12-31): 팀마다 끔(null) 또는 1 ~ 쿼터 수-1
alter table public.teams add column min_q int check (min_q is null or min_q between 1 and 7);
grant update (min_q) on public.teams to authenticated;
