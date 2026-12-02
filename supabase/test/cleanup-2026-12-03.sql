-- 2026-12-03 테스트서버(maniball) 보안 점검 후속, 정리 (적용 완료)
-- contacts_gone 은 트리거 함수라 직접 실행할 일이 없다. 본서버처럼 실행 권한을 거둔다.
-- 보조 함수 search_path 고정. 11-18, 11-26 백업 표는 파일로 보관한 뒤 지웠다.
begin;
revoke execute on function maniball.contacts_gone() from public, anon, authenticated;
alter function maniball.push_ev_label(jsonb) set search_path = maniball, public;
alter function maniball.x_today() set search_path = maniball, public;
alter function maniball.push_won(text) set search_path = maniball, public;
alter function maniball.x_guests(jsonb) set search_path = maniball, public;
alter function maniball.x_fee(text, integer, integer) set search_path = maniball, public;
alter function maniball.x_ev(jsonb) set search_path = maniball, public;
alter function maniball.x_ev_open(jsonb) set search_path = maniball, public;
alter function maniball.x_st(maniball.xapps) set search_path = maniball, public;
alter function maniball.x_due(jsonb) set search_path = maniball, public;
alter function maniball.demo_app_id(uuid, text) set search_path = maniball, public;
drop table maniball.mb_bk_seed_20261126_chat, maniball.mb_bk_seed_20261126_docs, maniball.mb_bk_seed_20261126_members;
drop schema mb_backup cascade;
commit;
