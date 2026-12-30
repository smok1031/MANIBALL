-- 되돌리는 시험: 마지막에 일부러 오류를 내서 모든 변경을 없앤다
do $$
declare
  ua uuid := gen_random_uuid(); ub uuid := gen_random_uuid(); uc uuid := gen_random_uuid();
  ta uuid; tb uuid; ea uuid; eb uuid; pa uuid; pb uuid; tok text; itok text; r json; n int; out text := '';
  procedure_ok boolean;
begin
  insert into auth.users (id, aud, role, email) values (ua, 'authenticated', 'authenticated', ua || '@t.test'), (ub, 'authenticated', 'authenticated', ub || '@t.test'), (uc, 'authenticated', 'authenticated', uc || '@t.test');

  -- A가 팀 만들기
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  ta := public.create_team('시험A', 'soccer', '#7CA4F0', '김에이');
  insert into public.players (team_id, num, name, p1) values (ta, 1, '골키퍼', 'GK') returning id into pa;
  insert into public.events (team_id, kind, starts_at) values (ta, 'match', now() + interval '2 day') returning id into ea;
  insert into public.attendance (event_id, player_id, team_id, status, quarters) values (ea, pa, ta, 'yes', '{2,3}');
  select quarters::text into out from public.attendance where event_id = ea; out := 'A 참석 쿼터 정리(yes면 비움): ' || out || E'\n';
  select link_token into tok from public.events where id = ea; select invite_token into itok from public.teams where id = ta;
  begin insert into public.players (team_id, num, name, p1) values (ta, 1, '중복', 'CB'); out := out || 'FAIL 중복 번호 들어감' || E'\n'; exception when unique_violation then out := out || 'PASS 중복 번호 막힘' || E'\n'; end;
  begin insert into public.players (team_id, num, name, p1) values (ta, 5, '이상', '골레이로'); out := out || 'FAIL 축구에 풋살 포지션' || E'\n'; exception when others then out := out || 'PASS 종목 포지션 검사' || E'\n'; end;
  begin update public.teams set sport = 'futsal' where id = ta; out := out || 'FAIL 종목 바꿈' || E'\n'; exception when insufficient_privilege then out := out || 'PASS 종목 못 바꿈' || E'\n'; end;
  begin update public.events set link_token = 'x' where id = ea; out := out || 'FAIL 링크 열쇠 바꿈' || E'\n'; exception when insufficient_privilege then out := out || 'PASS 링크 열쇠 못 바꿈' || E'\n'; end;

  -- B: 다른 팀
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  tb := public.create_team('시험B', 'futsal', '#69BA7C', '박비이');
  insert into public.players (team_id, num, name, p1) values (tb, 1, '비선수', '피보') returning id into pb;
  select count(*) into n from public.teams; out := out || 'B가 보는 팀 수(1이어야): ' || n || E'\n';
  select count(*) into n from public.players where team_id = ta; out := out || 'B가 보는 A 선수(0이어야): ' || n || E'\n';
  select count(*) into n from public.events where team_id = ta; out := out || 'B가 보는 A 일정(0이어야): ' || n || E'\n';
  update public.players set name = '해킹' where team_id = ta; get diagnostics n = row_count; out := out || 'B가 A 선수 고침(0이어야): ' || n || E'\n';
  delete from public.events where team_id = ta; get diagnostics n = row_count; out := out || 'B가 A 일정 지움(0이어야): ' || n || E'\n';
  begin insert into public.players (team_id, num, name, p1) values (ta, 9, '침입', 'ST'); out := out || 'FAIL B가 A에 선수 넣음' || E'\n'; exception when others then out := out || 'PASS B가 A에 선수 못 넣음' || E'\n'; end;
  begin insert into public.events (team_id, starts_at) values (tb, now() + interval '1 day') returning id into eb;
    insert into public.attendance (event_id, player_id, team_id, status) values (eb, pa, tb, 'yes'); out := out || 'FAIL B 일정에 A 선수 참석' || E'\n';
  exception when others then out := out || 'PASS 팀 엇갈림 막힘' || E'\n'; end;
  begin insert into public.guests (event_id, team_id, name, p1) values (ea, tb, '침입', '피보'); out := out || 'FAIL 남의 일정에 용병' || E'\n'; exception when others then out := out || 'PASS 남의 일정에 용병 못 넣음' || E'\n'; end;
  begin perform public.approve_join(ta, ub); out := out || 'FAIL B가 A 승인' || E'\n'; exception when others then out := out || 'PASS B가 A 승인 못 함' || E'\n'; end;

  -- C: 초대 링크로 신청
  perform set_config('request.jwt.claims', json_build_object('sub', uc, 'role', 'authenticated')::text, true);
  r := public.invite_info(itok); out := out || 'C 초대 정보: ' || r::text || E'\n';
  r := public.join_status(itok); out := out || 'C 상태: ' || r::text || E'\n';
  begin perform public.join_team(itok, 'kim', ''); out := out || 'FAIL 영문 이름 신청' || E'\n'; exception when others then out := out || 'PASS 영문 이름 막힘' || E'\n'; end;
  perform public.join_team(itok, '최씨이', '안녕');
  select count(*) into n from public.players where team_id = ta; out := out || '승인 전 C가 보는 A 선수(0이어야): ' || n || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  perform public.approve_join(ta, uc);
  perform set_config('request.jwt.claims', json_build_object('sub', uc, 'role', 'authenticated')::text, true);
  select count(*) into n from public.players where team_id = ta; out := out || '승인 후 C가 보는 A 선수(1이어야): ' || n || E'\n';
  delete from public.admins where team_id = ta and role = 'owner'; get diagnostics n = row_count; out := out || 'C가 대표 내보냄(0이어야): ' || n || E'\n';

  -- 로그인 안 한 사람
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'anon', true);
  begin select count(*) into n from public.teams; out := out || 'FAIL anon 표 읽음 ' || n || E'\n'; exception when insufficient_privilege then out := out || 'PASS anon 표 못 읽음' || E'\n'; end;
  begin perform public.create_team('x', 'soccer', '#000000', '가나'); out := out || 'FAIL anon 팀 만듦' || E'\n'; exception when insufficient_privilege then out := out || 'PASS anon 팀 못 만듦' || E'\n'; end;
  r := public.link_info(tok, 'devicedevice000001'); out := out || 'anon 링크 정보: ' || r::text || E'\n';
  r := public.link_info('AAAAAAAAAAAAAAAAAAAAAA', 'devicedevice000001'); out := out || '없는 링크: ' || r::text || E'\n';
  r := public.link_submit(tok, 'devicedevice000001', 'guest', 'kim', null, 'ST', '', ''); out := out || '영문 용병: ' || r::text || E'\n';
  r := public.link_submit(tok, 'devicedevice000002', 'guest', '홍길동', null, 'ST', 'CAM', '이준호'); out := out || '용병 보냄: ' || r::text || E'\n';
  r := public.link_submit(tok, 'devicedevice000002', 'player', '김선수', 45, 'GK', '', ''); out := out || '선수 신청: ' || r::text || E'\n';
  r := public.link_submit(tok, 'devicedevice000002', 'guest', '가나다', null, 'CB', '', ''); out := out || '3번째: ' || r::text || E'\n';
  r := public.link_submit(tok, 'devicedevice000002', 'guest', '라마바', null, 'CB', '', ''); out := out || '4번째(차단): ' || r::text || E'\n';
  r := public.link_info(tok, 'devicedevice000002'); out := out || '차단 기기 링크 정보: ' || r::text || E'\n';
  r := public.link_info(tok, 'devicedevice000003'); out := out || '다른 기기: ' || r::text || E'\n';
  perform set_config('role', 'postgres', true);
  select count(*) into n from public.guests where event_id = ea; out := out || '남은 용병(0이어야): ' || n || E'\n';
  select count(*) into n from public.player_requests where team_id = ta; out := out || '남은 선수 신청(0이어야): ' || n || E'\n';
  select removed into n from public.link_blocks where event_id = ea; out := out || '차단 기록 지운 수(3이어야): ' || n || E'\n';
  update public.events set link_open = false where id = ea;
  perform set_config('role', 'anon', true);
  r := public.link_info(tok, 'devicedevice000003'); out := out || '닫은 링크: ' || r::text || E'\n';
  perform set_config('role', 'postgres', true);
  raise exception E'시험 결과 (모두 되돌림)\n%', out;
end $$;
