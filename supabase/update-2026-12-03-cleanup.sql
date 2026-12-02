-- 2026-12-03 보안 점검 후속, 안 쓰는 것 정리 (본서버 public)
-- 1) 팀 지우기 요청(submit_inquiry)이 로그인 사용자에게 막혀 있던 것을 되돌린다.
--    함수 안에서 로그인 여부, 운영진 여부(delete_team), 길이, 하루 5건 제한을 확인한다.
-- 2) 보조 함수 9개의 search_path를 고정한다 (Supabase 경고 정리, 동작은 같음).
-- 3) 앱에서 부르지 않는 함수를 지운다: join_team(옛 바로 가입), x_rating(쓰지 않는 평점 요약),
--    request_join 인자 4개짜리(12-02에 번호 칸이 있는 5개짜리로 바뀜. 옛 화면은 2분 안에 새 버전으로 다시 열림).
--    지우기 전 정의는 supabase/archive/removed-functions-2026-12-03.sql 에 남겼다.
-- 4) 11-18, 11-25, 11-26에 만든 백업 스키마를 지운다.
--    내용은 파일로 내려받아 보관했다 (사용자 데이터라 저장소에는 올리지 않음).
--    push_conf, push_subs 백업은 지금 표와 같고, push_kakao 백업은 11-27에 없앤 카카오 알림의 옛 토큰이라 파일로 빼지 않았다.
begin;

grant execute on function public.submit_inquiry(uuid, text, text, text) to authenticated;

alter function public.x_today() set search_path = public;
alter function public.x_ev(jsonb) set search_path = public;
alter function public.x_ev_open(jsonb) set search_path = public;
alter function public.x_fee(text, integer, integer) set search_path = public;
alter function public.x_guests(jsonb) set search_path = public;
alter function public.x_st(public.xapps) set search_path = public;
alter function public.x_due(jsonb) set search_path = public;
alter function public.push_ev_label(jsonb) set search_path = public;
alter function public.push_won(text) set search_path = public;

drop function public.join_team(text, text);
drop function public.x_rating(uuid);
drop function public.request_join(text, text, text, text);

drop schema mb_backup cascade;
drop schema mb_bk_20261126 cascade;
drop schema mb_bk_20261126b cascade;

commit;
