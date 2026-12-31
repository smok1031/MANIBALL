-- 매니볼 2026-12-31 서버 변경 (바뀐 부분만). Supabase FCsoccer 프로젝트의 SQL 편집기에서 한 번에 실행한다.
-- 한 덩어리라 하나라도 실패하면 모두 되돌아간다. 두 번 실행해도 괜찮다.
begin;

-- 1. 장난 차단: 3분 안에 5번 이상 보내면 그 IP와 기기를 영구 차단한다
create table if not exists public.link_ip_blocks (
  ip_hash text primary key,
  team_id uuid references public.teams on delete set null,
  event_id uuid references public.events on delete set null,
  created_at timestamptz not null default now()
);
alter table public.link_ip_blocks enable row level security; -- 정책 없음: 앱에서는 아무도 읽거나 쓰지 못한다
revoke all on public.link_ip_blocks from public, anon, authenticated;

-- IP를 바꿀 때 섞는 비밀 값. DB 안에서 한 번 만들고 밖으로 나가지 않는다 (없으면 IPv4는 하나씩 넣어 보면 알아낼 수 있다)
create table if not exists public.link_secret (one boolean primary key default true check (one), k bytea not null default extensions.gen_random_bytes(32));
alter table public.link_secret enable row level security; -- 정책 없음
revoke all on public.link_secret from public, anon, authenticated;
insert into public.link_secret default values on conflict do nothing;

-- 차단으로 지워진 등록 수. 팀마다 숫자만 둔다 (누구인지, 어느 IP인지는 두지 않는다). 운영진은 읽기만 하고 고칠 수 없다
alter table public.teams add column if not exists link_wiped int not null default 0;

-- 하루만 두는 전송 기록에 어떤 등록이었는지를 함께 적어, 차단할 때 그 IP에서 온 등록도 지울 수 있게 한다
alter table public.link_hits add column if not exists guest_id uuid references public.guests on delete set null;
create index if not exists link_hits_guest on public.link_hits (guest_id) where guest_id is not null;

-- 같은 경기에 같은 이름이 또 오면 hold로 넣어 운영진이 고를 때까지 용병으로 치지 않는다. 운영진은 hold만 고칠 수 있다
alter table public.guests add column if not exists hold boolean not null default false;
grant update (hold) on public.guests to authenticated;

-- 보낸 곳의 IP를 알아볼 수 없게 바꾼 값. 모르면 null (null이면 IP로는 세지도 막지도 않는다)
-- 보내는 사람이 꾸밀 수 있는 x-forwarded-for는 쓰지 않고 cf-connecting-ip만 쓴다. IPv6은 한 집이 쓰는 묶음(/64)으로 본다
create or replace function public.mb_req_ip() returns text
language plpgsql stable security definer set search_path = public, extensions as $$
declare v text; a inet;
begin
  v := btrim(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip', ''));
  if v = '' then return null; end if;
  a := v::inet;
  if family(a) = 6 and a <<= '::ffff:0:0/96'::inet then a := regexp_replace(host(a), '^.*:', '')::inet; end if; -- IPv6 꼴로 적힌 IPv4
  if family(a) = 6 then v := host(network(set_masklen(a, 64))); else v := host(a); end if;
  return encode(extensions.hmac(convert_to('mb-ip:' || v, 'UTF8'), (select k from public.link_secret), 'sha256'), 'hex');
exception when others then return null;
end $$;

-- 매니볼 사이트에서 보낸 것인지. 브라우저는 다른 웹사이트가 보낸 요청에 그 사이트의 origin을 붙이고, 페이지가 이 값을 꾸밀 수 없다
-- origin이 없는 요청도 거절한다 (사장 결정 2026-12-31). 사이트 주소가 바뀌면 여기도 바꿔야 등록이 된다
create or replace function public.mb_origin_ok() returns boolean
language sql stable set search_path = public as $$
  select coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'origin', '') = 'https://fcsoccer.github.io'
$$;

create or replace function public.link_info(p_token text, p_device text) returns json
language plpgsql stable security definer set search_path = public, extensions as $$
declare e public.events; t public.teams; dev text;
begin
  if not public.mb_origin_ok() then return json_build_object('ok', false); end if;
  if p_token is null or p_token !~ '^[A-Za-z0-9]{10,40}$' then return json_build_object('ok', false); end if;
  select * into e from public.events where link_token = p_token;
  if not found or not e.link_open or now() >= public.mb_link_closes(e) then return json_build_object('ok', false); end if;
  if exists (select 1 from public.link_ip_blocks where ip_hash = public.mb_req_ip()) then return json_build_object('ok', false); end if;
  if p_device is not null and p_device ~ '^[A-Za-z0-9_-]{16,64}$' then
    dev := encode(extensions.digest('mb-dev:' || p_device, 'sha256'), 'hex');
    if exists (select 1 from public.link_blocks where device_hash = dev) then return json_build_object('ok', false); end if;
  end if;
  select * into t from public.teams where id = e.team_id;
  return json_build_object('ok', true, 'team', t.name, 'color', t.color, 'sport', t.sport, 'starts_at', e.starts_at);
end $$;

-- 다른 웹사이트에서 보낸 것은 거절하고 횟수에도 넣지 않는다 (남의 방문자 IP를 차단시키지 못하게)
-- 같은 기기에서 3초 안에 4번 이상: 그 기기를 영구 차단 (전과 같음)
-- 한 기기가 3분 안에 5번 이상: 그 IP와 기기를 영구 차단
-- 기기를 바꿔 가며 같은 IP에서 3분 안에 5번 이상: 그 IP를 영구 차단 (남이 4번 보내 둔 뒤 한 번 보낸 사람의 기기는 막지 않는다)
-- 차단된 기기에서 온 등록은 모두 지운다. 차단된 IP에서는 최근 3분 안에 온 등록만 지운다 (사장 결정 2026-12-31). 그 전에 온 등록은 남긴다
-- 3분 안에 같은 IP를 쓴 다른 사람의 등록은 함께 지워진다. 그 사람의 기기는 막지 않으므로 다른 곳에서 다시 보낼 수 있다
-- 지운 수는 등록이 지워진 팀마다 teams.link_wiped에 더한다
-- 같은 경기의 등록은 한 번에 하나씩 처리한다. 동시에 보내도 같은 이름이 둘 다 용병이 되거나 30명을 넘지 않는다
-- 같은 이름이 이미 있을 때: 같은 기기가 같은 내용을 다시 보냈거나 그 이름이 벌써 확인 대기 중인 기기면 저장하지 않고 dup, 그 밖에는 hold로 저장해 운영진이 고른다
-- 확인 대기는 이름 하나에 3건, 경기 하나에 10건, 한 IP에서 이름 하나에 1건까지. 넘으면 저장하지 않고 many로 알린다. 30명 제한은 대기를 빼고 센다
-- IP를 알 수 없으면 경기마다 3분에 10번까지만 받고 잠깐 기다리게 한다
create or replace function public.link_submit(p_token text, p_device text, p_kind text, p_name text, p_num int, p_p1 text, p_p2 text, p_by text) returns json
language plpgsql volatile security definer set search_path = public, extensions as $$
declare e public.events; s text; dev text; ip text; hid bigint; gid uuid; ids uuid[]; tids uuid[]; tid uuid; n int; since timestamptz; n3 int; nd int; ni int := 0; nm text; byn text; v2 text; same boolean;
begin
  if not public.mb_origin_ok() then return json_build_object('ok', false); end if;
  if p_device is null or p_device !~ '^[A-Za-z0-9_-]{16,64}$' or p_token is null or p_token !~ '^[A-Za-z0-9]{10,40}$' then return json_build_object('ok', false); end if;
  dev := encode(extensions.digest('mb-dev:' || p_device, 'sha256'), 'hex');
  ip := public.mb_req_ip();
  select * into e from public.events where link_token = p_token;
  if not found or not e.link_open or now() >= public.mb_link_closes(e) then return json_build_object('ok', false); end if;
  -- 한꺼번에 보내도 하나씩 세도록 줄을 세운다
  if ip is not null then perform pg_advisory_xact_lock(hashtextextended('mb-ip:' || ip, 0)); end if;
  perform pg_advisory_xact_lock(hashtextextended('mb-dev:' || dev, 0));
  if exists (select 1 from public.link_blocks where device_hash = dev) or exists (select 1 from public.link_ip_blocks where ip_hash = ip) then return json_build_object('ok', false); end if;
  -- 이 경기를 지우는 것과 겹쳐도 서로 기다리다 멈추지 않게, 다른 줄을 건드리기 전에 경기부터 잠근다. 그 사이 지워진 경기면 마감으로 답한다
  perform 1 from public.events where id = e.id for key share;
  if not found then return json_build_object('ok', false); end if;
  -- 하루 지난 기록 지우기. 다른 곳에서 만지고 있는 줄은 기다리지 않고 다음 전송 때 지운다
  delete from public.link_hits where id in (select id from public.link_hits where at < now() - interval '1 day' for update skip locked);
  -- 기다리라고 돌려보낸 것은 횟수에 넣지 않는다
  if ip is null and (select count(*) from public.link_hits where event_id = e.id and ip_hash = '' and at > clock_timestamp() - interval '3 minutes') >= 10 then return json_build_object('ok', false, 'wait', true); end if;
  insert into public.link_hits (device_hash, ip_hash, event_id, at) values (dev, coalesce(ip, ''), e.id, clock_timestamp()) returning id into hid;
  since := clock_timestamp() - interval '3 minutes'; -- 세는 때와 지우는 때를 같은 3분으로 맞춘다
  select count(*) filter (where at > clock_timestamp() - interval '3 seconds'), count(*) into n3, nd
    from public.link_hits where device_hash = dev and at > since;
  if ip is not null then select count(*) into ni from public.link_hits where ip_hash = ip and at > since; end if;
  if n3 >= 4 or nd >= 5 or ni >= 5 then
    -- 지울 등록을 한 번에 모아 늘 같은 순서로 잠근다 (여러 차단이 겹쳐도 서로 기다리다 멈추지 않게)
    select array_agg(x.id) into ids from (
      select g.id from public.guests g
      where ((n3 >= 4 or nd >= 5) and g.device_hash = dev)
        or (ip is not null and (nd >= 5 or ni >= 5) and g.id in (select h.guest_id from public.link_hits h where h.ip_hash = ip and h.guest_id is not null and h.at > since))
      order by g.id for update) x;
    with d as (delete from public.guests where id = any (ids) returning team_id) select coalesce(array_agg(team_id), '{}') into tids from d;
    if n3 >= 4 or nd >= 5 then
      with d as (delete from public.player_requests where device_hash = dev returning team_id) select tids || coalesce(array_agg(team_id), '{}') into tids from d;
    end if;
    -- 팀도 늘 같은 순서로 잠근다. 아래 차단 기록이 가리키는 팀까지 먼저 잠가 서로 기다리다 멈추지 않게 한다
    perform 1 from public.teams where id = any (tids || e.team_id) order by id for no key update;
    for tid, n in select x, count(*) from unnest(tids) x group by x order by x loop
      update public.teams set link_wiped = link_wiped + n where id = tid;
    end loop;
  end if;
  if ip is not null and (nd >= 5 or ni >= 5) then
    insert into public.link_ip_blocks (ip_hash, team_id, event_id) values (ip, e.team_id, e.id) on conflict (ip_hash) do nothing;
  end if;
  if n3 < 4 and nd < 5 and ni >= 5 then return json_build_object('ok', false); end if; -- IP만 막고 이 기기는 그대로 둔다
  if n3 >= 4 or nd >= 5 then
    insert into public.link_blocks (device_hash, team_id, event_id, removed) values (dev, e.team_id, e.id, cardinality(tids)) on conflict (device_hash) do nothing;
    return json_build_object('ok', false);
  end if;
  select sport into s from public.teams where id = e.team_id;
  nm := btrim(coalesce(p_name, '')); byn := btrim(coalesce(p_by, '')); v2 := coalesce(p_p2, '');
  if nm !~ '^[가-힣]{2,10}$' or not public.mb_pos_ok(s, coalesce(p_p1, '')) or (v2 <> '' and (not public.mb_pos_ok(s, v2) or v2 = p_p1)) then
    return json_build_object('ok', false, 'bad', true);
  end if;
  if p_kind = 'guest' then
    if byn <> '' and byn !~ '^[가-힣]{2,10}$' then return json_build_object('ok', false, 'bad', true); end if;
    perform pg_advisory_xact_lock(hashtextextended('mb-ev:' || e.id, 0));
    -- 차례를 기다리는 사이 링크가 닫혔으면 마감
    select * into e from public.events where id = e.id;
    if not found or not e.link_open or now() >= public.mb_link_closes(e) then return json_build_object('ok', false); end if;
    if exists (select 1 from public.guests g where g.event_id = e.id and g.name = nm and g.device_hash = dev and (g.hold or (g.p1 = p_p1 and g.p2 = v2 and g.by_name = byn))) then
      return json_build_object('ok', true, 'dup', true);
    end if;
    same := exists (select 1 from public.guests where event_id = e.id and name = nm and not hold);
    if same then
      if (select count(*) from public.guests where event_id = e.id and name = nm and hold) >= 3
        or (select count(*) from public.guests where event_id = e.id and hold) >= 10
        or (ip is not null and exists (select 1 from public.guests g join public.link_hits h on h.guest_id = g.id where g.event_id = e.id and g.name = nm and g.hold and h.ip_hash = ip)) then
        return json_build_object('ok', false, 'many', true); -- 저장하지 않았다
      end if;
    elsif (select count(*) from public.guests where event_id = e.id and via_link and not hold) >= 30 then return json_build_object('ok', false, 'full', true);
    end if;
    insert into public.guests (event_id, team_id, name, p1, p2, by_name, via_link, device_hash, hold) values (e.id, e.team_id, nm, p_p1, v2, byn, true, dev, same) returning id into gid;
    update public.link_hits set guest_id = gid where id = hid;
  else
    return json_build_object('ok', false, 'bad', true);
  end if;
  if same then return json_build_object('ok', true, 'hold', true); end if;
  return json_build_object('ok', true);
end $$;

-- 직접 정한 닫히는 때는 아무리 늦어도 경기 시작 하루 뒤까지다. 전에 저장된 끝나지 않는 시각도 이때 닫힌다
create or replace function public.mb_link_closes(e public.events) returns timestamptz
language sql stable as $$
  select case e.close_mode
    when 'hour' then e.starts_at - interval '1 hour'
    when 'eve' then (((e.starts_at at time zone 'Asia/Seoul')::date - 1) + time '22:00') at time zone 'Asia/Seoul'
    when 'custom' then least(coalesce(e.close_at, e.starts_at), e.starts_at + interval '1 day')
    else e.starts_at end
$$;

-- 3. 서버 확인: 지난 시각이나 경기 하루 뒤보다 늦은 시각으로 닫는 때를 정할 수 없고, 경기 날짜는 2000년부터 2년 뒤까지여야 하고, 골은 우리 점수를 넘을 수 없다
create or replace function public.mb_link_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (tg_op = 'INSERT' or new.starts_at is distinct from old.starts_at) and (not isfinite(new.starts_at) or new.starts_at > now() + interval '2 years') then raise exception 'start far'; end if;
  if (tg_op = 'INSERT' or new.starts_at is distinct from old.starts_at) and new.starts_at < '2000-01-01 00:00+09' then raise exception 'start old'; end if;
  if new.close_mode = 'custom' and (tg_op = 'INSERT' or new.close_mode is distinct from old.close_mode or new.close_at is distinct from old.close_at)
    and new.close_at > new.starts_at + interval '1 day' then raise exception 'close far'; end if;
  if tg_op = 'INSERT' then
    if new.close_mode = 'custom' and new.close_at <= now() then raise exception 'close past'; end if;
    return new;
  end if;
  if not old.link_open or now() >= public.mb_link_closes(old) then
    new.link_open := false; -- 닫힌 링크는 다시 열 수 없다
  elsif new.link_open and (new.close_mode is distinct from old.close_mode or new.close_at is distinct from old.close_at)
    and now() >= public.mb_link_closes(new) then
    raise exception 'close past';
  end if;
  if new.score_us < old.score_us and new.score_us < (select count(*) from public.goals where event_id = new.id) then raise exception 'score below goals'; end if;
  return new;
end $$;
drop trigger if exists events_link_guard on public.events;
create trigger events_link_guard before insert or update on public.events for each row execute function public.mb_link_guard();

create or replace function public.mb_goal_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare us int;
begin
  -- 경기 줄을 잠그고 세어서, 동시에 넣어도 점수를 넘지 않는다
  select score_us into us from public.events where id = new.event_id for update;
  if (select count(*) from public.goals where event_id = new.event_id) >= coalesce(us, 0) then raise exception 'goals over score'; end if;
  return new;
end $$;
drop trigger if exists goals_guard on public.goals;
create trigger goals_guard before insert on public.goals for each row execute function public.mb_goal_guard();

-- 4. 길이 제한 (이미 있는 줄은 그대로 두고, 앞으로 쓰는 것만 확인한다)
alter table public.teams drop constraint if exists teams_name_len, add constraint teams_name_len check (char_length(name) <= 20) not valid;
alter table public.players drop constraint if exists players_name_len, add constraint players_name_len check (char_length(name) <= 20) not valid;
alter table public.guests drop constraint if exists guests_text_len, add constraint guests_text_len check (char_length(name) <= 20 and char_length(by_name) <= 20) not valid;
alter table public.goals drop constraint if exists goals_text_len, add constraint goals_text_len check (char_length(scorer) between 1 and 40 and char_length(assist) <= 40) not valid;
alter table public.attendance drop constraint if exists attendance_quarters_ok, add constraint attendance_quarters_ok check (cardinality(quarters) <= 8 and quarters <@ '{1,2,3,4,5,6,7,8}'::int[]) not valid;

-- 4. 운영진 초대 링크의 새 열쇠 만들기: 그 팀 운영진만. 예전 링크는 바로 못 쓰게 된다
create or replace function public.renew_invite(p_team uuid) returns text
language plpgsql volatile security definer set search_path = public as $$
declare tok text;
begin
  if not public.mb_is_admin(p_team) then raise exception 'not admin'; end if;
  update public.teams set invite_token = public.mb_token() where id = p_team returning invite_token into tok;
  return tok;
end $$;

-- 새 함수 권한: 필요한 것만 연다
revoke execute on function public.mb_req_ip() from public, anon, authenticated;
revoke execute on function public.mb_origin_ok() from public, anon, authenticated;
revoke execute on function public.mb_link_guard() from public, anon, authenticated;
revoke execute on function public.mb_goal_guard() from public, anon, authenticated;
revoke execute on function public.renew_invite(uuid) from public, anon, authenticated;
grant execute on function public.renew_invite(uuid) to authenticated;
revoke execute on function public.link_info(text, text) from public;
revoke execute on function public.link_submit(text, text, text, text, int, text, text, text) from public;
grant execute on function public.link_info(text, text) to anon, authenticated;
grant execute on function public.link_submit(text, text, text, text, int, text, text, text) to anon, authenticated;

commit;
