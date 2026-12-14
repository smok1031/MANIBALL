"""참석 명단 공개 화면 시험용 자료 (2026-12-14). 로컬 Postgres에만. 로컬 팀 자료를 지운다.
Usage: python3 who_seed.py "host=/var/tmp/pgt port=5499 user=postgres dbname=t3" soccer|futsal
팀원 16명, 정원 10: 참석 8 + 늦참 2(축구), 대기 2, 불참 2, 미응답 1, 받은 용병 1. 첫 줄에 팀원(나) uid를 찍는다
"""
import sys, json, datetime, psycopg2

DSN, SPORT = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "soccer")
conn = psycopg2.connect(DSN); conn.autocommit = True
U = ["00000000-0000-0000-0000-0000000001%02d" % i for i in range(17)]
OWNER, ME = U[0], U[1]

def su(sql, args=None):
    with conn.cursor() as c:
        c.execute(sql, args); return c.fetchall() if c.description else c.rowcount

def as_user(uid, sql, args=None):
    with conn.cursor() as c:
        c.execute("begin")
        try:
            c.execute("set local role authenticated")
            c.execute("select set_config('request.jwt.claim.sub', %s, true)", (uid,))
            c.execute(sql, args); out = c.fetchall() if c.description else c.rowcount
            c.execute("commit"); return out
        except Exception as e:
            c.execute("rollback"); raise

for i, u in enumerate(U):
    su("insert into auth.users (id, email) values (%s, %s) on conflict do nothing", (u, f"u{i}@x.kr"))
su("truncate public.teams cascade"); su("delete from public.join_requests"); su("delete from public.push_outbox"); su("delete from public.push_subs")
su("update public.maint set state = 'off', start_at = null, end_at = null where id = 1")
tid = as_user(OWNER, "select public.create_team(%s)", ("명단 시험 FC",))[0][0]
code = as_user(OWNER, "select public.team_invite_code(%s)", (tid,))[0][0]
NAMES = ["정운영", "김도현", "최성호", "서동현", "윤재민", "강태윤", "임하준", "이준호", "한지훈", "박민수", "오세진", "신유찬", "류진우", "백승민", "안도윤", "노태경", "권민재"]
POS_S = [("CB", "RB"), ("CAM", "ST"), ("GK", ""), ("RB", "RCB"), ("LCB", "LB"), ("LB", "LW"), ("CDM", "CM"), ("LW", "CAM"), ("CM", "CAM"), ("ST", "CAM"), ("RW", "ST"), ("CM", "CDM"), ("LW", ""), ("ST", "LW"), ("RW", "LW"), ("RB", "RW"), ("RW", "")]
POS_F = [("픽소", "아라"), ("아라", "피보"), ("골레이로", ""), ("픽소", "아라"), ("픽소", "아라"), ("아라", "피보"), ("픽소", ""), ("아라", "피보"), ("피보", "아라"), ("피보", ""), ("아라", ""), ("아라", "픽소"), ("아라", ""), ("피보", "아라"), ("아라", "피보"), ("픽소", "아라"), ("아라", "")]
POS = POS_S if SPORT == "soccer" else POS_F
for i, u in enumerate(U[1:], 1):
    as_user(u, "select public.request_join(%s, %s, %s, %s)", (code, NAMES[i], "", ""))
    as_user(OWNER, "select public.answer_join(%s, %s, true)", (tid, u))

KST = datetime.timezone(datetime.timedelta(hours=9))
now = datetime.datetime.now(KST)
day = (now + datetime.timedelta(days=4)).strftime("%Y-%m-%d")
su("update public.docs set data = data || %s where team_id = %s and coll = 'team' and id = 'settings'", (json.dumps({"sport": SPORT, "app": "maniball"}), tid))
if not su("select 1 from public.docs where team_id = %s and coll = 'team' and id = 'settings'", (tid,)):
    su("insert into public.docs (team_id, coll, id, data) values (%s, 'team', 'settings', %s)", (tid, json.dumps({"sport": SPORT, "app": "maniball", "teamName": "명단 시험 FC"})))
EID = "ev_who1"
ev = {"id": EID, "type": "match", "date": day, "time": "20:00", "end": "22:00", "place": "상암 보조구장", "opp": "노을 FC", "cap": 10,
      "guests": {"gk1": {"name": "최민혁", "pos": "LB", "pos2": "LCB", "by": U[5], "at": (now - datetime.timedelta(hours=30)).isoformat(), "inCap": True}}}
su("insert into public.docs (team_id, coll, id, data) values (%s, 'events', %s, %s)", (tid, EID, json.dumps(ev)))
# 표: 시간 순서가 곧 자리 순서
plan = [(2, "yes"), (3, "yes"), (1, "yes"), (4, "yes"), (6, "yes"), (7, "yes"), (8, "yes"), (9, "late", 2), (10, "late", 3), (11, "yes"), (12, "yes"), (13, "yes"), (14, "no"), (15, "no")]
for k, item in enumerate(plan):
    i, s = item[0], item[1]
    v = {"s": s, "at": (now - datetime.timedelta(hours=48 - k)).isoformat()}
    if len(item) > 2: v["q"] = item[2]
    su("insert into public.docs (team_id, coll, id, data) values (%s, 'rsvp', %s, %s) on conflict (team_id, coll, id) do update set data = public.docs.data || excluded.data",
       (tid, U[i], json.dumps({"ev": {EID: v}})))
for i, u in enumerate(U):
    prof = {"name": NAMES[i], "num": str(i + 1), "pos1": POS[i][0], "pos2": POS[i][1]}
    su("insert into public.docs (team_id, coll, id, data) values (%s, 'rsvp', %s, %s) on conflict (team_id, coll, id) do update set data = public.docs.data || excluded.data",
       (tid, u, json.dumps({"profile": prof, "agreedAt": now.isoformat(), "pid": "p" + str(i)})))
print(ME, tid, EID)
