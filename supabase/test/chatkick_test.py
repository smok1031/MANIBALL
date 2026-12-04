"""대화상대 내보내기 서버 규칙 시험 (2026-12-04). 로컬 Postgres + Supabase 흉내 위에서. 이 시험은 로컬 팀 자료를 지운다.
Usage: python3 chatkick_test.py "host=/var/tmp/pgt port=5499 user=postgres dbname=t3"
"""
import sys, json, datetime, psycopg2

DSN = sys.argv[1]
OWNER, ADMIN, MEM, OTHER = ("00000000-0000-0000-0000-00000000000" + c for c in "abcd")
MEM2 = "00000000-0000-0000-0000-00000000000f"
MERC = "00000000-0000-0000-0000-00000000000e"
conn = psycopg2.connect(DSN); conn.autocommit = True
fails = []

def ok(name, cond, extra=""):
    print(("ok:   " if cond else "FAIL: ") + name, "" if cond else extra)
    if not cond: fails.append(name)

def as_user(uid, sql, args=None):
    with conn.cursor() as c:
        c.execute("begin")
        try:
            c.execute("set local role authenticated")
            c.execute("select set_config('request.jwt.claim.sub', %s, true)", (uid or "",))
            c.execute(sql, args)
            out = c.fetchall() if c.description else c.rowcount
            c.execute("commit"); return out
        except Exception as e:
            c.execute("rollback"); return e

def su(sql, args=None):
    with conn.cursor() as c:
        c.execute(sql, args); return c.fetchall() if c.description else c.rowcount

denied = lambda r: isinstance(r, Exception)
err = lambda r, word: isinstance(r, Exception) and word in str(r)

for u, m in ((MEM2, "mem2@x.kr"), (MERC, "merc@x.kr")):
    su("insert into auth.users (id, email) values (%s, %s) on conflict do nothing", (u, m))
su("truncate public.teams cascade"); su("delete from public.join_requests"); su("delete from public.push_outbox"); su("delete from public.push_subs"); su("delete from storage.objects")
su("update public.maint set state = 'off', start_at = null, end_at = null where id = 1")
tid = as_user(OWNER, "select public.create_team('내보내기 시험 FC')")[0][0]
code = as_user(OWNER, "select public.team_invite_code(%s)", (tid,))[0][0]
for uid, nm in ((MEM, "이세영"), (ADMIN, "김성우"), (MEM2, "박지민")):
    as_user(uid, "select public.request_join(%s, %s, %s, %s)", (code, nm, "", ""))
    as_user(OWNER, "select public.answer_join(%s, %s, true)", (tid, uid))
as_user(OWNER, "select public.set_member_role(%s, %s, 'admin')", (tid, ADMIN))

KST = datetime.timezone(datetime.timedelta(hours=9))
now = datetime.datetime.now(KST)
def at(minutes):
    t = now + datetime.timedelta(minutes=minutes); return t.strftime("%Y-%m-%d"), t.strftime("%H:%M")
def ev(id, data):
    r = as_user(ADMIN, "insert into public.docs (team_id, coll, id, data) values (%s, 'events', %s, %s)", (tid, id, json.dumps({"id": id, **data})))
    if denied(r): print("일정 실패", id, r)
def vote(uid, eid, s):
    cur = su("select data from public.docs where team_id = %s and coll = 'rsvp' and id = %s", (tid, uid))
    data = cur[0][0] if cur else {"ev": {}}
    data.setdefault("ev", {})[eid] = {"s": s, "at": now.isoformat()}
    return su("insert into public.docs (team_id, coll, id, data) values (%s, 'rsvp', %s, %s) on conflict (team_id, coll, id) do update set data = excluded.data", (tid, uid, json.dumps(data)))
def send(uid, room, body):
    su("update public.chat set created_at = created_at - interval '6 seconds' where user_id = %s", (uid,))
    return as_user(uid, "select public.chat_send(%s, %s, %s)", (tid, room, body))
kick = lambda who, room, u: as_user(who, "select public.chat_kick(%s, %s, %s)", (tid, room, u))
lines = lambda u, k: su("select count(*) from public.chat where team_id = %s and user_id = %s and kind = %s", (tid, u, k))[0][0]
people = lambda room: [str(r[0]) for r in su("select unnest(public.chat_people(%s, %s))", (tid, room))]

d0, t0 = at(-150); _, e0 = at(-30)
ev("live", {"date": d0, "time": t0, "end": e0, "type": "match", "voteClose": "manual"})
d1, t1 = at(-300); _, e1 = at(-150)
ev("gone", {"date": d1, "time": t1, "end": e1, "type": "match"})

# 1) 권한
vote(MEM, "live", "yes"); vote(MEM2, "live", "yes")
ok("참석한 팀원은 방에 씀", not denied(send(MEM, "live", "안녕하세요")))
ok("팀원은 내보낼 수 없음", err(kick(MEM2, "live", MEM), "admin_only"))
ok("운영진은 내보낼 수 없음 (부운영진)", err(kick(OWNER, "live", ADMIN), "not_kickable"))
ok("운영진은 내보낼 수 없음 (팀장)", err(kick(ADMIN, "live", OWNER), "not_kickable"))
ok("자기 자신은 내보낼 수 없음", err(kick(ADMIN, "live", ADMIN), "not_kickable"))
ok("팀 밖 사람은 내보낼 수 없음", err(kick(ADMIN, "live", OTHER), "not_kickable"))
ok("전체 대화방에는 내보내기 없음", err(kick(ADMIN, "all", MEM), "no_room"))
ok("운영진 대화방에는 내보내기 없음", err(kick(ADMIN, "ops", MEM), "no_room"))
ok("닫힌 방에서는 내보낼 수 없음", err(kick(ADMIN, "gone", MEM), "room_closed"))
ok("없는 일정은 내보낼 수 없음", err(kick(ADMIN, "nope", MEM), "no_room"))

# 2) 내보내기
r = kick(ADMIN, "live", MEM)
ok("운영진이 팀원을 내보냄", r == [(1,)], r)
ok("내보냄 줄이 남음 (누가 내보냈는지)", su("select name, body from public.chat where kind = 'kick'") == [("이세영", "김성우")])
ok("내보낸 사람은 방에 못 씀", err(send(MEM, "live", "왜요"), "not_in_room"))
ok("참석 투표는 그대로", su("select data -> 'ev' -> 'live' ->> 's' from public.docs where team_id = %s and coll = 'rsvp' and id = %s", (tid, MEM))[0][0] == "yes")
ok("이미 내보낸 사람은 다시 내보내지 않음", kick(ADMIN, "live", MEM) == [(0,)])
ok("알림 받는 사람에서 빠짐", MEM not in people("live") and MEM2 in people("live"))
ok("다른 팀원은 그대로 씀", not denied(send(MEM2, "live", "저는 있어요")))
ok("방 사진 올리기도 막힘", as_user(MEM, "select public.chat_can_post(%s, %s)", (tid, "live")) == [(False,)])
ok("전체 대화방에는 그대로 씀", not denied(send(MEM, "all", "전체방은 돼요")))

# 3) 참석을 바꿔도 다시 들어오지 않음
vote(MEM, "live", "no")
ok("불참으로 바꿔도 '나갔어요' 줄을 남기지 않음", lines(MEM, "left") == 0)
vote(MEM, "live", "yes")
ok("다시 참석해도 '들어왔어요' 줄을 남기지 않음", lines(MEM, "join") == 0)
ok("다시 참석해도 방에 못 씀 (운영진 초대가 있어야)", err(send(MEM, "live", "다시 왔어요"), "not_in_room"))

# 4) 다시 초대
r = as_user(ADMIN, "select public.chat_invite(%s, %s, %s::uuid[])", (tid, "live", [MEM]))
ok("내보낸 사람을 대화상대 초대로 다시 넣음", r == [(1,)], r)
ok("다시 들어오면 씀", not denied(send(MEM, "live", "고마워요")))
ok("알림 받는 사람에 다시 들어옴", MEM in people("live"))
ok("다시 넣은 뒤 또 내보낼 수 있음", kick(ADMIN, "live", MEM) == [(1,)])
ok("또 못 씀", err(send(MEM, "live", "또요"), "not_in_room"))

# 5) 초대로 들어온 사람 (투표 안 함) 내보내기
r = as_user(ADMIN, "select public.chat_invite(%s, %s, %s::uuid[])", (tid, "live", [MEM2]))
ok("이미 방에 있는 사람은 초대 안 함", r == [(0,)], r)
vote(MEM2, "live", "no")
ok("정원 안에서 불참: 나갔어요", lines(MEM2, "left") == 1)
as_user(ADMIN, "select public.chat_invite(%s, %s, %s::uuid[])", (tid, "live", [MEM2]))
ok("초대로 들어온 사람을 내보냄", kick(ADMIN, "live", MEM2) == [(1,)])
ok("초대로 들어왔다 내보내진 사람은 못 씀", err(send(MEM2, "live", "x"), "not_in_room"))

# 6) 다른 팀에서 온 용병
pid = su("insert into public.xposts (kind, team_id, event_id, created_by) values ('hire', %s, 'live', %s) returning id", (tid, ADMIN))[0][0]
su("insert into public.xapps (post_id, kind, user_id, name, pos, status, decided_at) values (%s, 'hire', %s, '최용병', 'CB', 'yes', now() - interval '1 hour')", (pid, MERC))
su("insert into public.chat (team_id, room, user_id, name, body, kind, created_at) values (%s, 'live', %s, '최용병', 'CB', 'merc', now() - interval '59 minutes')", (tid, MERC))
ok("용병은 방에 씀", not denied(send(MERC, "live", "안녕하세요 용병입니다")))
before = as_user(MERC, "select count(*) from public.chat where team_id = %s and room = 'live'", (tid,))[0][0]
ok("용병을 내보냄", kick(ADMIN, "live", MERC) == [(1,)])
ok("내보낸 용병은 못 씀", err(send(MERC, "live", "x"), "not_in_room"))
ok("내보낸 용병은 사진도 못 올림", as_user(MERC, "select public.chat_can_post(%s, %s)", (tid, "live")) == [(False,)])
send(ADMIN, "live", "용병 나간 뒤 글")
after = as_user(MERC, "select count(*) from public.chat where team_id = %s and room = 'live'", (tid,))[0][0]
ok("내보낸 용병은 나간 뒤 글을 못 읽음 (내보냄 줄까지는 읽음)", after == before + 1, (before, after))
ok("내보낸 용병은 알림 받는 사람에서 빠짐", MERC not in people("live"))
ok("내보낸 용병을 다시 초대함", as_user(ADMIN, "select public.chat_invite(%s, %s, %s::uuid[])", (tid, "live", [MERC])) == [(1,)])
ok("다시 들어온 용병은 씀", not denied(send(MERC, "live", "다시 왔어요")))
ok("확정 안 된 사람은 용병으로 초대 안 됨", as_user(ADMIN, "select public.chat_invite(%s, %s, %s::uuid[])", (tid, "live", [OTHER])) == [(0,)])

# 7) 함수 권한
ok("내부 함수(chat_kick_at)는 직접 못 부름", denied(as_user(MEM, "select public.chat_kick_at(%s, 'live', %s)", (tid, MEM))))
ok("로그인 안 한 사람은 못 부름", denied(as_user(None, "select public.chat_kick(%s, 'live', %s)", (tid, MEM))))
def bad_kind():
    try: su("insert into public.chat (team_id, room, user_id, name, kind) values (%s, 'live', %s, 'x', 'boot')", (tid, MEM)); return False
    except Exception: return True
ok("글 종류는 정한 것만 (kick은 되고 다른 값은 안 됨)", bad_kind())

print(f"\n실패 {len(fails)} 개" + (", 모두 통과" if not fails else ": " + ", ".join(fails)))
sys.exit(1 if fails else 0)
