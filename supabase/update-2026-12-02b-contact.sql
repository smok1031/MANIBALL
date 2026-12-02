-- 2026-12-02 연락처 (시안 A안). 휴대폰 번호는 고를 수 있고, 같은 팀 운영진만 본다. 여러 번 실행해도 안전하다. 있는 자료는 지우거나 바꾸지 않는다.
--  1. 가입 신청에 휴대폰 번호(선택)를 남길 수 있다. 운영진만 본다 (join_requests 읽기 정책 그대로). 거절하면 번호를 바로 지운다
--  2. 받아 주면 번호를 팀 연락처(docs, coll = 'contacts', id = 사용자 id)로 옮긴다 (안 남겼으면 안 남김 표시만). 연락처 문서는 운영진만 읽는다 (docs 읽기 정책 그대로)
--  3. 팀원이 스스로 번호를 넣거나 지운다 (set_my_contact). 빈 번호로 저장하면 "물어봤고 안 남김"만 남는다
--  4. 팀을 나가거나 내보내지거나 탈퇴하면 그 팀 연락처를 바로 지운다
-- 번호 형식: 010으로 시작하는 11자리 숫자만 (하이픈 없이 저장)

alter table public.join_requests add column if not exists tel text not null default '';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'join_requests_tel_check' and conrelid = 'public.join_requests'::regclass) then
    alter table public.join_requests add constraint join_requests_tel_check check (tel ~ '^(010[0-9]{8})?$');
  end if;
end $$;

-- 가입 신청 (번호 포함). 예전 4칸짜리 함수는 그대로 둔다 (번호 없이)
create or replace function public.request_join(p_code text, p_name text, p_message text, p_device text, p_tel text) returns text
language plpgsql security definer set search_path = public as $$
declare tid uuid; tname text; kn text; t text := regexp_replace(coalesce(p_tel, ''), '\D', '', 'g');
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if t !~ '^(010[0-9]{8})?$' then raise exception 'bad_tel'; end if;
  select id, name into tid, tname from public.teams where invite_code = p_code;
  if tid is null then raise exception 'bad_code'; end if;
  if exists (select 1 from public.members where team_id = tid and user_id = auth.uid()) then return 'member'; end if;
  if length(trim(coalesce(p_name, ''))) < 1 or length(trim(p_name)) > 20 or length(coalesce(p_message, '')) > 100 then raise exception 'bad_request'; end if;
  if (select count(*) from public.join_requests where user_id = auth.uid() and status = 'pending' and team_id <> tid) >= 5 then raise exception 'request_limit'; end if;
  select left(coalesce(raw_user_meta_data ->> 'nickname', raw_user_meta_data ->> 'name', ''), 40) into kn from auth.users where id = auth.uid();
  insert into public.join_requests (team_id, user_id, team_name, display_name, kakao_name, message, device, tel, status, created_at)
  values (tid, auth.uid(), left(tname, 40), trim(p_name), coalesce(kn, ''), trim(coalesce(p_message, '')), case when p_device in ('phone', 'pc') then p_device else '' end, t, 'pending', now())
  on conflict (team_id, user_id) do update set display_name = excluded.display_name, message = excluded.message, device = excluded.device, tel = excluded.tel,
    team_name = excluded.team_name, kakao_name = excluded.kakao_name, status = 'pending', created_at = now();
  return 'pending';
end $$;

-- 승인 또는 거절. 승인하면 번호를 팀 연락처로 옮기고, 거절하면 번호를 지운다
create or replace function public.answer_join(p_team uuid, p_user uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
declare r public.join_requests;
begin
  if coalesce(public.team_role(p_team), '') not in ('owner', 'admin') then raise exception 'admin_only'; end if;
  select * into r from public.join_requests where team_id = p_team and user_id = p_user and status = 'pending';
  if r.user_id is null then raise exception 'no_request'; end if;
  if p_ok then
    insert into public.members (team_id, user_id, role, display_name) values (p_team, p_user, 'member', left(r.display_name, 30))
    on conflict (team_id, user_id) do nothing;
    -- 가입 신청에서 이미 물어봤으니, 번호를 안 남겼으면 "안 남김"으로 적어 다시 묻지 않는다
    insert into public.docs (team_id, coll, id, data) values (p_team, 'contacts', p_user::text,
      case when coalesce(r.tel, '') <> '' then jsonb_build_object('tel', r.tel, 'at', now()) else jsonb_build_object('tel', '', 'skip', true, 'at', now()) end)
    on conflict (team_id, coll, id) do update set data = excluded.data;
    delete from public.join_requests where team_id = p_team and user_id = p_user;
  else
    update public.join_requests set status = 'rejected', tel = '' where team_id = p_team and user_id = p_user;
  end if;
end $$;

-- 내 번호 넣기, 바꾸기, 지우기 (빈 번호 = 남기지 않음). 팀원만
create or replace function public.set_my_contact(p_team uuid, p_tel text) returns void
language plpgsql security definer set search_path = public as $$
declare t text := regexp_replace(coalesce(p_tel, ''), '\D', '', 'g');
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not public.is_member(p_team) then raise exception 'not_allowed'; end if;
  if t !~ '^(010[0-9]{8})?$' then raise exception 'bad_tel'; end if;
  insert into public.docs (team_id, coll, id, data)
  values (p_team, 'contacts', auth.uid()::text, case when t = '' then jsonb_build_object('tel', '', 'skip', true, 'at', now()) else jsonb_build_object('tel', t, 'at', now()) end)
  on conflict (team_id, coll, id) do update set data = excluded.data;
end $$;

-- 내 번호 보기 (팀원은 연락처 문서를 직접 못 읽는다). 물어본 적이 없으면 null
create or replace function public.my_contact(p_team uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('tel', coalesce(data ->> 'tel', ''), 'asked', true)
  from public.docs where team_id = p_team and coll = 'contacts' and id = auth.uid()::text and public.is_member(p_team)
$$;

revoke all on function public.request_join(text, text, text, text, text), public.set_my_contact(uuid, text), public.my_contact(uuid) from public, anon;
grant execute on function public.request_join(text, text, text, text, text), public.set_my_contact(uuid, text), public.my_contact(uuid) to authenticated;

-- 팀을 떠나면 그 팀 연락처를 지운다 (나가기, 내보내기, 탈퇴, Admin 넘기고 나가기 모두 members 줄이 지워진다)
create or replace function public.contacts_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.docs where team_id = old.team_id and coll = 'contacts' and id = old.user_id::text;
  return null;
exception when foreign_key_violation then return null; -- 팀째 지우는 중
end $$;
drop trigger if exists members_contacts_gone on public.members;
create trigger members_contacts_gone after delete on public.members for each row execute function public.contacts_gone();
