-- 2026-12-03 본서버에서 지운 함수의 지우기 직전 정의 (되살릴 때 이 파일을 그대로 실행)
-- 앱에서 부르지 않음을 확인: join_team, x_rating 호출 없음, request_join 은 인자 5개짜리만 부름.

CREATE OR REPLACE FUNCTION public.join_team(p_code text, p_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare tid uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select id into tid from public.teams where invite_code = p_code;
  if tid is null then raise exception 'bad_code'; end if;
  insert into public.members (team_id, user_id, role, display_name)
  values (tid, auth.uid(), 'member', left(coalesce(nullif(trim(p_name), ''), public.my_name(), ''), 30))
  on conflict (team_id, user_id) do nothing;
  return tid;
end $function$;
revoke all on function public.join_team(text, text) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.request_join(p_code text, p_name text, p_message text, p_device text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare tid uuid; tname text; kn text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select id, name into tid, tname from public.teams where invite_code = p_code;
  if tid is null then raise exception 'bad_code'; end if;
  if exists (select 1 from public.members where team_id = tid and user_id = auth.uid()) then return 'member'; end if;
  if length(trim(coalesce(p_name, ''))) < 1 or length(trim(p_name)) > 20 or length(coalesce(p_message, '')) > 100 then raise exception 'bad_request'; end if;
  -- 가입 승인제를 끈 팀은 신청 없이 바로 팀원이 된다
  if coalesce((select data ->> 'joinApproval' from public.docs where team_id = tid and coll = 'team' and id = 'settings'), 'true') = 'false' then
    insert into public.members (team_id, user_id, role, display_name) values (tid, auth.uid(), 'member', left(trim(p_name), 30)) on conflict (team_id, user_id) do nothing;
    delete from public.join_requests where team_id = tid and user_id = auth.uid();
    return 'member';
  end if;
  if (select count(*) from public.join_requests where user_id = auth.uid() and status = 'pending' and team_id <> tid) >= 5 then raise exception 'request_limit'; end if;
  select left(coalesce(raw_user_meta_data ->> 'nickname', raw_user_meta_data ->> 'name', ''), 40) into kn from auth.users where id = auth.uid();
  insert into public.join_requests (team_id, user_id, team_name, display_name, kakao_name, message, device, status, created_at)
  values (tid, auth.uid(), left(tname, 40), trim(p_name), coalesce(kn, ''), trim(coalesce(p_message, '')), case when p_device in ('phone', 'pc') then p_device else '' end, 'pending', now())
  on conflict (team_id, user_id) do update set display_name = excluded.display_name, message = excluded.message, device = excluded.device,
    team_name = excluded.team_name, kakao_name = excluded.kakao_name, status = 'pending', created_at = now();
  return 'pending';
end $function$;
revoke all on function public.request_join(text, text, text, text) from public, anon;
grant execute on function public.request_join(text, text, text, text) to authenticated;

CREATE OR REPLACE FUNCTION public.x_rating(u uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'n', (select count(*) from public.xrates r where r.user_id = u),
    'avg', (select round(avg(stars)::numeric, 1) from public.xrates r where r.user_id = u),
    'noshow', (select count(*) from public.docs d, jsonb_each(case when jsonb_typeof(d.data -> 'guests') = 'object' then d.data -> 'guests' else '{}'::jsonb end) g(k, v)
               where d.coll = 'events' and v -> 'ext' ->> 'uid' = u::text and coalesce(d.data ->> 'date', '') ~ '^\d{4}-\d{2}-\d{2}$' and (d.data ->> 'date')::date < public.x_today()
                 and jsonb_typeof(d.data -> 'check') = 'object' and d.data -> 'check' <> '{}'::jsonb and coalesce(d.data -> 'check' ->> k, '') not in ('in', 'late')))
$function$;
revoke all on function public.x_rating(uuid) from public, anon, authenticated;
