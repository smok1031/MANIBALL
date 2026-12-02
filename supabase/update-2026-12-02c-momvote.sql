-- 2026-12-02 MOM 투표는 본인만 본다 (운영진도 못 읽음). 여러 번 실행해도 안전하다. 표 내용은 그대로 옮기고 지우지 않는다.
--  예전에는 MOM 표가 팀원마다의 uvote 문서(mom)에 있었고, 운영진은 팀 문서를 모두 읽을 수 있어 누가 누구를 골랐는지 기기로 받을 수 있었다
--  1. MOM 표를 새 문서 종류 mvote(id = 사용자 id)로 옮긴다. mvote는 본인만 읽고 쓴다 (운영진 포함 남은 못 읽고, 못 고치고, 못 지운다)
--  2. 결과(누가 몇 표, 낸 사람 수)는 지금처럼 서버가 tally로 센다. 화면은 그대로
--  3. 예전 화면(캐시)이 uvote에 mom을 써도, 서버가 바로 mvote로 옮기고 uvote에서는 뺀다
--  4. 규칙(경기 끝난 뒤부터 다음 날 23:59까지, 한 번만, 이날 온 사람끼리, 자기 자신은 못 고름)은 mvote에도 똑같이

-- 1. 문서 종류에 mvote 추가 (지금 목록을 읽어 하나만 더한다)
do $$
declare d text;
begin
  select pg_get_constraintdef(oid) into d from pg_constraint where conname = 'docs_coll_check' and conrelid = 'public.docs'::regclass;
  if d is not null and position('mvote' in d) = 0 then
    if position('''gone''::text' in d) = 0 then raise exception 'docs_coll_check 모양이 예상과 달라요: %', d; end if;
    execute 'alter table public.docs drop constraint docs_coll_check';
    execute 'alter table public.docs add constraint docs_coll_check ' || replace(d, '''gone''::text', '''gone''::text, ''mvote''::text');
  end if;
end $$;

-- 2. 읽기, 쓰기 규칙: 운영진은 mvote만 빼고 팀 문서 전체, mvote는 누구든 자기 것만
drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated using (
  (public.is_admin(team_id) and coll <> 'mvote')
  or (public.is_member(team_id) and (
        coll in ('team','players','events','rsvp','notices','tally','gone')
     or (coll in ('mydues','payreq','uvote','guestreq','mvote') and id = auth.uid()::text)))
);
drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert to authenticated with check (
  (public.is_admin(team_id) and coll <> 'mvote')
  or (public.is_member(team_id) and coll in ('rsvp','payreq','uvote','guestreq','mvote') and id = auth.uid()::text)
);
drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated using (
  (public.is_admin(team_id) and coll <> 'mvote')
  or (public.is_member(team_id) and coll in ('rsvp','payreq','uvote','guestreq','mvote') and id = auth.uid()::text)
) with check (
  (public.is_admin(team_id) and coll <> 'mvote')
  or (public.is_member(team_id) and coll in ('rsvp','payreq','uvote','guestreq','mvote') and id = auth.uid()::text)
);
drop policy if exists docs_delete on public.docs;
create policy docs_delete on public.docs for delete to authenticated using (
  (public.is_admin(team_id) and coll <> 'mvote')
  or (public.is_member(team_id) and coll in ('payreq','guestreq') and id = auth.uid()::text)
);

-- 3. 서버 함수들: MOM 규칙과 집계를 mvote에도
do $$
declare d text; a text; b text; n int;
begin
  -- 3-1. 규칙 (docs_member_guard): uvote의 MOM 규칙을 mvote에도 쓴다
  d := pg_get_functiondef('public.docs_member_guard()'::regprocedure);
  if position('''mvote''' in d) = 0 then
    a := 'public.is_admin(new.team_id) and new.coll <> ''uvote''';
    n := (length(d) - length(replace(d, a, ''))) / length(a);
    if n = 1 then d := replace(d, a, 'public.is_admin(new.team_id) and new.coll not in (''uvote'', ''mvote'')');
    else -- 예전 모양: 운영진은 모든 규칙을 건너뛴다. mvote만은 운영진도 규칙대로
      a := 'or public.is_admin(new.team_id) then return new;';
      n := (length(d) - length(replace(d, a, ''))) / length(a);
      if n <> 1 then raise exception 'docs_member_guard 운영진 건너뛰기 조건이 % 곳이에요', n; end if;
      d := replace(d, a, 'or (public.is_admin(new.team_id) and new.coll <> ''mvote'') then return new;');
    end if;
    a := 'elsif new.coll = ''uvote'' then';
    n := (length(d) - length(replace(d, a, ''))) / length(a);
    if n <> 1 then raise exception 'docs_member_guard uvote 갈래가 % 곳이에요', n; end if;
    d := replace(d, a, 'elsif new.coll in (''uvote'', ''mvote'') then');
    execute d;
  end if;

  -- 3-2. 집계 (recount_tally): MOM 표는 mvote에서 센다 (옮기기 전 uvote에 남은 것도 같이)
  d := pg_get_functiondef('public.recount_tally(uuid)'::regprocedure);
  if position('''mvote''' in d) = 0 then
    a := 'where d.team_id = t and d.coll = ''uvote'' and coalesce(x.v, '''') <> ''''
       and exists (select 1 from public.docs e where e.team_id = t and e.coll = ''events'' and e.id = x.k)';
    n := (length(d) - length(replace(d, a, ''))) / length(a);
    if n <> 1 then raise exception 'recount_tally MOM 줄이 % 곳이에요', n; end if;
    d := replace(d, a, 'where d.team_id = t and d.coll in (''uvote'', ''mvote'') and coalesce(x.v, '''') <> ''''
       and exists (select 1 from public.docs e where e.team_id = t and e.coll = ''events'' and e.id = x.k)');
    execute d;
  end if;

  -- 3-3. 회원 탈퇴: 내 MOM 표도 지운다
  d := pg_get_functiondef('public.delete_my_account()'::regprocedure);
  if position('''mvote''' in d) = 0 then
    a := 'coll in (''rsvp'', ''mydues'', ''payreq'', ''uvote'', ''guestreq'')';
    n := (length(d) - length(replace(d, a, ''))) / length(a);
    if n <> 1 then raise exception 'delete_my_account 지우는 목록이 % 곳이에요', n; end if;
    execute replace(d, a, 'coll in (''rsvp'', ''mydues'', ''payreq'', ''uvote'', ''guestreq'', ''mvote'')');
  end if;
end $$;

-- 4. 표가 바뀌면 다시 센다 (uvote와 같은 집계 함수)
drop trigger if exists mvote_recount_iu on public.docs;
create trigger mvote_recount_iu after insert or update on public.docs for each row when (new.coll = 'mvote') execute function public.on_uvote_change();
drop trigger if exists mvote_recount_d on public.docs;
create trigger mvote_recount_d after delete on public.docs for each row when (old.coll = 'mvote') execute function public.on_uvote_change();

-- 5. uvote에 mom이 들어오면(예전 화면) mvote로 옮기고 uvote에서는 뺀다. 규칙 검사는 uvote에 쓸 때 이미 끝났다
create or replace function public.mvote_move() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if jsonb_typeof(new.data -> 'mom') = 'object' and new.data -> 'mom' <> '{}'::jsonb then
    perform set_config('maniball.sys', '1', true);
    insert into public.docs (team_id, coll, id, data) values (new.team_id, 'mvote', new.id, jsonb_build_object('mom', new.data -> 'mom'))
    on conflict (team_id, coll, id) do update set data = jsonb_set(public.docs.data, '{mom}', coalesce(public.docs.data -> 'mom', '{}'::jsonb) || (excluded.data -> 'mom'));
    update public.docs set data = data - 'mom' where team_id = new.team_id and coll = 'uvote' and id = new.id;
    perform set_config('maniball.sys', '', true);
  elsif new.data ? 'mom' then
    update public.docs set data = data - 'mom' where team_id = new.team_id and coll = 'uvote' and id = new.id;
  end if;
  return null;
end $$;
revoke execute on function public.mvote_move() from public, anon, authenticated;
drop trigger if exists uvote_mom_move on public.docs;
create trigger uvote_mom_move after insert or update on public.docs for each row when (new.coll = 'uvote' and new.data ? 'mom') execute function public.mvote_move();

-- 6. 지금까지 낸 표 옮기기: uvote의 mom을 mvote로 (이미 옮긴 것과 합친다), uvote에서는 뺀다
do $$
begin
  perform set_config('maniball.sys', '1', true);
  insert into public.docs (team_id, coll, id, data)
  select team_id, 'mvote', id, jsonb_build_object('mom', data -> 'mom') from public.docs
   where coll = 'uvote' and jsonb_typeof(data -> 'mom') = 'object' and data -> 'mom' <> '{}'::jsonb
  on conflict (team_id, coll, id) do update set data = jsonb_set(public.docs.data, '{mom}', coalesce(public.docs.data -> 'mom', '{}'::jsonb) || (excluded.data -> 'mom'));
  update public.docs set data = data - 'mom' where coll = 'uvote' and data ? 'mom';
  perform set_config('maniball.sys', '', true);
end $$;
