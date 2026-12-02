-- 2026-12-02 시안 반영분 (MOM 새 규칙, 투표 여는 때 알림). 자료는 지우거나 바꾸지 않고 함수만 고친다. 여러 번 실행해도 안전하다.
--  1. MOM 투표: 경기가 끝나는 시각(event_end)에 열리고 다음 날 23:59(그다음 날 0시 전)까지 받는다. 예전에는 경기 시작부터 다음 날 12시까지
--  2. 알림: 투표가 열리는 때(시간 정하기, 랜덤)가 되면 팀원에게, 경기가 끝나 MOM 투표가 열리면 이날 온 사람에게 한 번씩
-- 지금 돌아가는 함수 정의에서 그 조각만 바꾼다 (다른 고친 내용은 그대로 둔다)

do $$
declare d text; a text; b text; n int;
begin
  -- 1. MOM 투표 받는 때
  d := pg_get_functiondef('public.docs_member_guard()'::regprocedure);
  a := 'if clock_timestamp() < public.event_start(ev)
           or clock_timestamp() >= (((ev ->> ''date'')::date + 1) + time ''12:00'') at time zone ''Asia/Seoul'' then raise exception ''mom_closed''';
  b := 'if clock_timestamp() < public.event_end(ev)
           or clock_timestamp() >= (((ev ->> ''date'')::date + 2) + time ''00:00'') at time zone ''Asia/Seoul'' then raise exception ''mom_closed''';
  if position(b in d) = 0 then
    n := (length(d) - length(replace(d, a, ''))) / length(a);
    if n <> 1 then raise exception 'docs_member_guard 안의 MOM 시간 조건이 % 곳이에요 (1곳이어야 함)', n; end if;
    execute replace(d, a, b);
  end if;

  -- 2. 알림 (5분마다 도는 push_scan)
  d := pg_get_functiondef('public.push_scan()'::regprocedure);
  if position('momopen:' in d) = 0 then
    a := '    -- 내전 인원: 상대 미정 경기에';
    n := (length(d) - length(replace(d, a, ''))) / length(a);
    if n <> 1 then raise exception 'push_scan 안의 내전 인원 줄이 % 곳이에요 (1곳이어야 함)', n; end if;
    d := replace(d, a, '    -- MOM 투표가 열림: 경기가 끝나고 30분 안에 한 번, 이날 온 사람에게
    if r.data ->> ''type'' in (''match'', ''scrim'') and public.event_end(r.data) <= now() and public.event_end(r.data) > now() - interval ''30 minutes'' then
      select array_agg(m.user_id) into uids from public.members m where m.team_id = r.team_id and public.came_to(r.team_id, r.data, r.id, m.user_id::text);
      total := total + public.push_add(r.team_id, uids, ''mom'', tn,
        public.push_ev_label(r.data) || '' MOM 투표가 열렸어요. 다음 날 23:59까지 뽑아 주세요'', ''#/game/'' || r.id, ''momopen:'' || r.team_id || '':'' || r.id);
    end if;
' || a);
    a := '  -- 공지 투표 마감 하루 전';
    n := (length(d) - length(replace(d, a, ''))) / length(a);
    if n <> 1 then raise exception 'push_scan 안의 공지 투표 줄이 % 곳이에요 (1곳이어야 함)', n; end if;
    d := replace(d, a, '  -- 투표가 열림 (시간 정하기, 랜덤): 열리고 30분 안에 한 번, 팀원 모두에게. 랜덤은 열린 뒤에야 알림이 간다
  for r in select x.team_id, x.id, x.data from public.docs x where x.coll = ''events'' and coalesce(x.data ->> ''openAt'', '''') ~ ''^\d{4}-\d{2}-\d{2}T''
      and jsonb_typeof(x.data -> ''cancel'') is distinct from ''object''
      and (x.data ->> ''openAt'')::timestamptz <= now() and (x.data ->> ''openAt'')::timestamptz > now() - interval ''30 minutes'' loop
    select name into tn from public.teams where id = r.team_id;
    select array_agg(m.user_id) into uids from public.members m where m.team_id = r.team_id;
    total := total + public.push_add(r.team_id, uids, ''vote'', coalesce(tn, ''매니볼''),
      public.push_ev_label(r.data) || '' 투표가 열렸어요'', ''#/event/'' || r.id, ''open:'' || r.team_id || '':'' || r.id || '':'' || (r.data ->> ''openAt''));
  end loop;
' || a);
    execute d;
  end if;
end $$;
revoke all on function public.push_scan() from public, anon, authenticated;
