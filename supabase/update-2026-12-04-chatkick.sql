-- 2026-12-04: 대화상대 내보내기 (시안 승인분)
-- 운영진이 열린 경기 방에서 잘못 초대한 사람 등을 그 방에서만 내보낸다. 참석 투표와 라인업은 그대로다.
-- 내보낸 사람은 나가기 전 글까지만 보이고 새 글을 쓸 수 없다. 운영진이 대화상대 초대로 다시 넣을 수 있다.
-- 운영진(owner, admin)은 내보낼 수 없다. 우리 팀원과 다른 팀에서 온 용병을 내보낼 수 있다.
-- 지금 있는 글과 자료는 지우거나 바꾸지 않는다. 종류 값 하나와 함수만 더하고 바꾼다. 여러 번 실행해도 안전하다.

-- 1) 글 종류에 'kick'(내보냄)을 더한다. 줄: user_id = 내보낸 사람, name = 그 사람 이름, body = 내보낸 운영진 이름
do $$ begin
  alter table public.chat drop constraint if exists chat_kind_ok;
  alter table public.chat add constraint chat_kind_ok check (kind is null or kind in ('left', 'join', 'merc', 'inv', 'kick'));
end $$;

-- 2) 지금 내보내진 상태인지: 마지막 내보냄 뒤에 다시 초대받지 않았으면 그 내보낸 시각, 아니면 null
create or replace function public.chat_kick_at(t uuid, r text, u uuid) returns timestamptz
language sql stable security definer set search_path = public as $$
  select case when c.kind = 'kick' then c.created_at end from public.chat c
  where c.team_id = t and c.room = r and c.user_id = u and c.kind in ('kick', 'inv') order by c.id desc limit 1
$$;
revoke all on function public.chat_kick_at(uuid, text, uuid) from public, anon, authenticated;

-- 3) 방에 있는 사람: 내보내지지 않았고, 정원 안 참석과 늦참이거나 운영진이 초대한 사람
create or replace function public.in_room(t uuid, eid text, u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.chat_kick_at(t, eid, u) is null and (
    coalesce((select d.data -> 'ev' -> eid ->> 's' in ('yes', 'late')
      and public.in_cap_at(t, eid, u::text, d.data -> 'ev' -> eid ->> 'at')
    from public.docs d where d.team_id = t and d.coll = 'rsvp' and d.id = u::text), false)
  or coalesce((select c.kind = 'inv' from public.chat c where c.team_id = t and c.room = eid and c.user_id = u and c.kind in ('inv', 'left')
    order by c.id desc limit 1), false))
$$;
revoke all on function public.in_room(uuid, text, uuid) from public, anon, authenticated;

-- 4) 읽기: 다른 팀에서 온 용병은 들어온 뒤부터 내보내진 때까지의 글만 (우리 팀원은 지금처럼 화면에서 자른다)
create or replace function public.chat_can_read(t uuid, r text, at timestamptz) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when r like 'm-%' then public.chat_match_ok(t, r)
    when r = 'ops' then public.is_admin(t)
    when public.is_member(t) then true
    when r = 'all' then false
    else at >= coalesce(public.chat_merc_since(t, r), 'infinity'::timestamptz)
      and at <= coalesce(public.chat_kick_at(t, r, auth.uid()), 'infinity'::timestamptz) end
$$;
revoke all on function public.chat_can_read(uuid, text, timestamptz) from public, anon;
grant execute on function public.chat_can_read(uuid, text, timestamptz) to authenticated;

-- 5) 쓰기와 사진 올리기: 내보내진 용병은 못 쓴다 (팀원은 in_room에서 막힌다)
create or replace function public.chat_can_post(t uuid, r text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or t is null or r is null or r !~ '^[A-Za-z0-9_:.@+-]{1,80}$' then return false; end if;
  if r = 'ops' then if not public.is_admin(t) then return false; end if;
  elsif r = 'all' then if not public.is_member(t) then return false; end if;
  elsif r like 'm-%' then if not public.chat_match_ok(t, r) then return false; end if;
  else
    if not exists (select 1 from public.docs where team_id = t and coll = 'events' and id = r) then return false; end if;
    if public.is_admin(t) then null;
    elsif public.is_member(t) then if not public.in_room(t, r, me) then return false; end if;
    elsif public.chat_merc_since(t, r) is null or public.chat_kick_at(t, r, me) is not null then return false;
    end if;
  end if;
  return public.chat_room_open(t, r);
end $$;

create or replace function public.chat_send(p_team uuid, p_room text, p_body text, p_photos text[] default null) returns json
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  b text := btrim(coalesce(p_body, ''));
  ph text[] := coalesce(p_photos, '{}');
  m record; nm text; ev jsonb; row public.chat; lbl text; x text; f text[];
begin
  if me is null then raise exception 'not_member' using errcode = '42501'; end if;
  if char_length(b) > 1000 or (char_length(b) = 0 and cardinality(ph) = 0) then raise exception 'bad_body' using errcode = '22023'; end if;
  if p_room is null or p_room !~ '^[A-Za-z0-9_:.@+-]{1,80}$' then raise exception 'no_room' using errcode = '22023'; end if;
  if p_room = 'ops' then
    if not public.is_admin(p_team) then raise exception 'not_allowed' using errcode = '42501'; end if;
    lbl := '운영진 대화방';
  elsif p_room = 'all' then
    if not public.is_member(p_team) then raise exception 'not_member' using errcode = '42501'; end if;
    lbl := '전체 대화방';
  elsif p_room like 'm-%' then
    if not public.chat_match_ok(p_team, p_room) then raise exception 'not_allowed' using errcode = '42501'; end if;
    lbl := '매칭 방';
  else
    select data into ev from public.docs where team_id = p_team and coll = 'events' and id = p_room;
    if ev is null then raise exception 'no_room' using errcode = '22023'; end if;
    if public.is_admin(p_team) then null;
    elsif public.is_member(p_team) then
      if not public.in_room(p_team, p_room, me) then raise exception 'not_in_room' using errcode = '42501'; end if;
    elsif public.chat_merc_since(p_team, p_room) is null then raise exception 'not_member' using errcode = '42501';
    elsif public.chat_kick_at(p_team, p_room, me) is not null then raise exception 'not_in_room' using errcode = '42501';
    end if;
    lbl := public.push_ev_label(ev) || ' 방';
  end if;
  if not public.chat_room_open(p_team, p_room) then raise exception 'room_closed' using errcode = '42501'; end if;
  if (select count(*) from public.chat where user_id = me and created_at > now() - interval '5 seconds') >= 5 then
    raise exception 'too_fast' using errcode = '42501';
  end if;
  -- 사진: 내가 이 방 자리에 올린 것만, 한 번씩만, 한 글에 4장까지
  if cardinality(ph) > 4 or cardinality(ph) <> (select count(distinct y) from unnest(ph) y) then raise exception 'bad_photos' using errcode = '22023'; end if;
  foreach x in array ph loop
    f := string_to_array(coalesce(x, ''), '/');
    if cardinality(f) <> 4 or f[1] <> p_team::text or f[2] <> p_room or f[3] <> me::text or f[4] !~ '^[A-Za-z0-9_-]{8,64}\.(jpg|png|webp)$'
       or not exists (select 1 from storage.objects o where o.bucket_id = 'mb-chat' and o.name = x)
       or exists (select 1 from public.chat c where c.team_id = p_team and c.room = p_room and x = any(c.photos)) then
      raise exception 'bad_photos' using errcode = '22023';
    end if;
  end loop;
  select * into m from public.chat_mask(b);
  select left(coalesce(nullif(display_name, ''), '이름 없음'), 30) into nm from public.members where team_id = p_team and user_id = me;
  if nm is null and p_room like 'm-%' then
    select left(coalesce(nullif(x2.display_name, ''), '운영진'), 30) into nm from public.members x2 where x2.user_id = me and x2.role in ('owner', 'admin')
      and x2.team_id = (select (d.data -> 'xmatch' ->> 'team')::uuid from public.docs d where d.team_id = p_team and d.coll = 'events' and d.id = substr(p_room, 3)) limit 1;
  end if;
  if nm is null then
    select left(coalesce(nullif(a.name, ''), '용병'), 30) into nm from public.xapps a join public.xposts p on p.id = a.post_id
      where p.team_id = p_team and p.event_id = p_room and a.user_id = me and a.status = 'yes' limit 1;
  end if;
  insert into public.chat (team_id, room, user_id, name, body, masked, photos)
  values (p_team, p_room, me, coalesce(nm, '이름 없음'), coalesce(m.body, ''), coalesce(m.n, 0), nullif(ph, '{}'))
  returning * into row;
  if m.n > 0 and to_regprocedure('public.push_add(uuid, uuid[], text, text, text, text, text)') is not null then
    perform public.push_add(p_team, public.push_admins(p_team), 'chat_curse', '대화에서 욕설을 가렸어요',
      row.name || '님 글, ' || lbl, '#/chat/' || p_room, 'chat_curse:' || row.id);
  end if;
  perform public.chat_notify(row);
  return json_build_object('id', row.id, 'room', row.room, 'user_id', row.user_id, 'name', row.name, 'body', row.body,
    'masked', row.masked, 'hidden', row.hidden, 'kind', row.kind, 'photos', row.photos, 'created_at', row.created_at);
end $$;
revoke all on function public.chat_send(uuid, text, text, text[]) from public, anon;
grant execute on function public.chat_send(uuid, text, text, text[]) to authenticated;

-- 6) 알림 받는 사람: 내보내진 용병은 뺀다 (팀원은 in_room에서 빠진다)
create or replace function public.chat_people(t uuid, r text) returns uuid[]
language plpgsql stable security definer set search_path = public as $$
declare out uuid[]; ev jsonb; o text;
begin
  if r = 'ops' then
    select array_agg(user_id) into out from public.members where team_id = t and role in ('owner', 'admin');
  elsif r = 'all' then
    select array_agg(user_id) into out from public.members where team_id = t;
  elsif r like 'm-%' then
    select data into ev from public.docs where team_id = t and coll = 'events' and id = substr(r, 3);
    o := ev -> 'xmatch' ->> 'team';
    select array_agg(user_id) into out from public.members where role in ('owner', 'admin')
      and (team_id = t or (coalesce(o, '') ~ '^[0-9a-f-]{36}$' and team_id = o::uuid));
  else
    select array_agg(m.user_id) into out from public.members m where m.team_id = t
      and (m.role in ('owner', 'admin') or public.in_room(t, r, m.user_id));
    out := coalesce(out, '{}') || coalesce((select array_agg(a.user_id) from public.xapps a join public.xposts p on p.id = a.post_id
      where p.team_id = t and p.event_id = r and p.kind = 'hire' and a.status = 'yes' and public.chat_kick_at(t, r, a.user_id) is null), '{}');
  end if;
  return coalesce(out, '{}');
end $$;
revoke all on function public.chat_people(uuid, text) from public, anon, authenticated;

-- 7) 참석을 바꿔도 내보내진 사람에게는 '나갔어요', '들어왔어요' 줄을 남기지 않는다 (다시 들어오려면 운영진 초대)
create or replace function public.rsvp_after_trg() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  o jsonb := case when tg_op = 'UPDATE' then old.data else '{}'::jsonb end;
  k text; ne jsonb; oe jsonb; nm text; was_in boolean; last text; inv boolean;
begin
  if coalesce(current_setting('maniball.scan', true), '') = '1' then return null; end if;
  if new.coll = 'events' then
    if (new.data -> 'cap') is distinct from (o -> 'cap') or (new.data -> 'guests') is distinct from (o -> 'guests') then perform public.wait_scan(new.team_id, new.id); end if;
    return null;
  end if;
  if jsonb_typeof(new.data -> 'ev') <> 'object' then return null; end if;
  for k, ne in select * from jsonb_each(new.data -> 'ev') loop
    oe := o -> 'ev' -> k;
    if (ne ->> 's') is not distinct from (oe ->> 's') and (ne ->> 'at') is not distinct from (oe ->> 'at') then continue; end if;
    perform public.wait_scan(new.team_id, k);
    if not public.chat_room_open(new.team_id, k) then continue; end if;
    select left(coalesce(nullif(display_name, ''), '이름 없음'), 30) into nm from public.members where team_id = new.team_id and user_id::text = new.id;
    if nm is null then continue; end if;
    if public.chat_kick_at(new.team_id, k, new.id::uuid) is not null then continue; end if;
    last := null;
    select kind into last from public.chat where team_id = new.team_id and room = k and user_id::text = new.id and kind in ('left', 'join', 'inv') order by id desc limit 1;
    inv := last = 'inv';
    if coalesce(oe ->> 's', '') in ('yes', 'late') and coalesce(ne ->> 's', '') not in ('yes', 'late') then
      -- 정원 안에 있던 사람만 (대기였던 사람은 방에 없었다), 초대받은 사람도
      was_in := inv or (not coalesce((oe ->> 'w')::boolean, false) and public.in_cap_at(new.team_id, k, new.id, oe ->> 'at'));
      if was_in then insert into public.chat (team_id, room, user_id, name, kind) values (new.team_id, k, new.id::uuid, nm, 'left'); end if;
    elsif inv and coalesce(ne ->> 's', '') = 'no' and coalesce(oe ->> 's', '') <> 'no' then
      insert into public.chat (team_id, room, user_id, name, kind) values (new.team_id, k, new.id::uuid, nm, 'left');
    elsif coalesce(ne ->> 's', '') in ('yes', 'late') and coalesce(oe ->> 's', '') not in ('yes', 'late') then
      if last = 'left' and public.in_room(new.team_id, k, new.id::uuid) then insert into public.chat (team_id, room, user_id, name, kind) values (new.team_id, k, new.id::uuid, nm, 'join'); end if;
    end if;
  end loop;
  return null;
exception when others then
  raise warning 'rsvp_after_trg: %', sqlerrm;
  return null;
end $$;
revoke all on function public.rsvp_after_trg() from public, anon, authenticated;

-- 8) 운영진이 열린 경기 방에서 한 사람을 내보낸다. 운영진은 못 내보낸다. 이미 방에 없으면 아무것도 하지 않는다(0)
create or replace function public.chat_kick(p_team uuid, p_room text, p_user uuid) returns int
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); nm text; by_nm text; rl text; ev jsonb;
begin
  if me is null or not public.is_admin(p_team) then raise exception 'admin_only' using errcode = '42501'; end if;
  if p_room is null or p_room in ('all', 'ops') or p_room like 'm-%' or p_room !~ '^[A-Za-z0-9_:.@+-]{1,80}$' then raise exception 'no_room' using errcode = '22023'; end if;
  select data into ev from public.docs where team_id = p_team and coll = 'events' and id = p_room;
  if ev is null then raise exception 'no_room' using errcode = '22023'; end if;
  if not public.chat_room_open(p_team, p_room) then raise exception 'room_closed' using errcode = '42501'; end if;
  if p_user is null or p_user = me then raise exception 'not_kickable' using errcode = '22023'; end if;
  if to_regprocedure('public.rl_hit(text, integer, integer)') is not null then perform public.rl_hit('chat_kick', 20, 60); end if;
  select role, left(coalesce(nullif(display_name, ''), '이름 없음'), 30) into rl, nm from public.members where team_id = p_team and user_id = p_user;
  if rl is not null then
    if rl <> 'member' then raise exception 'not_kickable' using errcode = '42501'; end if;
    if not public.in_room(p_team, p_room, p_user) then return 0; end if;
  else
    -- 다른 팀에서 온 용병: 이 경기 용병으로 확정된 사람만
    select left(coalesce(nullif(a.name, ''), '용병'), 30) into nm from public.xapps a join public.xposts p on p.id = a.post_id
      where p.team_id = p_team and p.event_id = p_room and p.kind = 'hire' and a.kind = 'hire' and a.user_id = p_user and a.status = 'yes' limit 1;
    if nm is null then raise exception 'not_kickable' using errcode = '22023'; end if;
    if public.chat_kick_at(p_team, p_room, p_user) is not null then return 0; end if;
  end if;
  select left(coalesce(nullif(display_name, ''), '운영진'), 30) into by_nm from public.members where team_id = p_team and user_id = me;
  insert into public.chat (team_id, room, user_id, name, body, kind) values (p_team, p_room, p_user, nm, coalesce(by_nm, '운영진'), 'kick');
  return 1;
end $$;
revoke all on function public.chat_kick(uuid, text, uuid) from public, anon;
grant execute on function public.chat_kick(uuid, text, uuid) to authenticated;

-- 9) 대화상대 초대: 내보낸 사람도 다시 넣을 수 있다 (우리 팀원, 그리고 내보냈던 다른 팀 용병)
create or replace function public.chat_invite(p_team uuid, p_room text, p_users uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); u uuid; nm text; by_nm text; n int := 0; ev jsonb; rid bigint;
begin
  if me is null or not public.is_admin(p_team) then raise exception 'admin_only' using errcode = '42501'; end if;
  if p_room is null or p_room in ('all', 'ops') or p_room like 'm-%' or p_room !~ '^[A-Za-z0-9_:.@+-]{1,80}$' then raise exception 'no_room' using errcode = '22023'; end if;
  select data into ev from public.docs where team_id = p_team and coll = 'events' and id = p_room;
  if ev is null then raise exception 'no_room' using errcode = '22023'; end if;
  if not public.chat_room_open(p_team, p_room) then raise exception 'room_closed' using errcode = '42501'; end if;
  if coalesce(cardinality(p_users), 0) = 0 or cardinality(p_users) > 60 then raise exception 'bad_users' using errcode = '22023'; end if;
  if to_regprocedure('public.rl_hit(text, integer, integer)') is not null then perform public.rl_hit('chat_inv', 20, 60); end if;
  select left(coalesce(nullif(display_name, ''), '운영진'), 30) into by_nm from public.members where team_id = p_team and user_id = me;
  foreach u in array coalesce((select array_agg(distinct x) from unnest(p_users) x where x is not null), '{}') loop
    nm := null;
    select left(coalesce(nullif(display_name, ''), '이름 없음'), 30) into nm from public.members where team_id = p_team and user_id = u and role = 'member';
    if nm is not null then
      if public.in_room(p_team, p_room, u) then continue; end if;
    elsif not exists (select 1 from public.members where team_id = p_team and user_id = u) and public.chat_kick_at(p_team, p_room, u) is not null then
      -- 내보냈던 다른 팀 용병: 이 경기 용병으로 확정된 사람만 다시 넣는다
      select left(coalesce(nullif(a.name, ''), '용병'), 30) into nm from public.xapps a join public.xposts p on p.id = a.post_id
        where p.team_id = p_team and p.event_id = p_room and p.kind = 'hire' and a.kind = 'hire' and a.user_id = u and a.status = 'yes' limit 1;
      if nm is null then continue; end if;
    else continue;
    end if;
    insert into public.chat (team_id, room, user_id, name, body, kind) values (p_team, p_room, u, nm, coalesce(by_nm, '운영진'), 'inv') returning id into rid;
    n := n + 1;
    if to_regprocedure('public.push_add(uuid, uuid[], text, text, text, text, text)') is not null then
      perform public.push_add(p_team, array[u], 'chat', left(public.push_ev_label(ev) || ' 방', 60), coalesce(by_nm, '운영진') || '님이 대화방에 초대했어요', '#/chat/' || p_room, 'chat_inv:' || rid);
    end if;
  end loop;
  return n;
end $$;
revoke all on function public.chat_invite(uuid, text, uuid[]) from public, anon;
grant execute on function public.chat_invite(uuid, text, uuid[]) to authenticated;
