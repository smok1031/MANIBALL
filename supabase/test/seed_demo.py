# 체험(데모) 자료 묶음 (2026-12-02): 체험하는 사람이 축구팀 5개, 풋살팀 3개에 들어가고, 다른 팀(매칭, 용병 글)과 내 용병 신청 기록이 함께 보인다.
#   teams: 체험하는 사람이 들어가는 팀 8개. 첫 팀(체험 FC)은 seed_coherent.py demojson 의 자세한 묶음, 나머지는 아래 gen_team 으로 만든다
#   world: 모두가 함께 보는 다른 팀 (축구 3, 풋살 2). 매칭 글, 구인 글, 지난 용병 기록과 평가
#   mine:  체험하는 사람마다 따로 만드는 팀 2개. 내 용병 신청 기록(확정, 입금 기다림, 지난 경기, 거절)이 보이게. 글은 닫혀 있어 다른 사람 목록에 안 나온다
# 자료끼리 앞뒤가 맞게: 참석 투표한 사람만 정원, 출석, 라인업, 골, MOM에. 점수와 골 수가 같고, 벌금은 수칙 금액대로, 회비 장부와 내가 낼 돈이 같다.
# 시각은 {{...}} 표 (seed_coherent.py 와 같다). {{app:KEY}} 는 체험을 시작할 때 팀마다 정해지는 신청 id, {{appx:KEY}} 는 그 용병의 출석 열쇠('x'+id)
# 쓰는 법: python3 seed_demo.py <스키마> > demo_pack.sql   (demo.sql 뒤에 실행)
import sys, json, os, subprocess

SCH = sys.argv[1] if len(sys.argv) > 1 else "public"
HERE = os.path.dirname(os.path.abspath(__file__))
ME = "{{me}}"
J = lambda x: json.dumps(x, ensure_ascii=False)
Q = lambda s: "'" + s.replace("'", "''") + "'"

def node_lineups(jobs):
    out = subprocess.run(["node", os.path.join(HERE, "lineup_gen.mjs")], input=J(jobs), capture_output=True, text=True, check=True).stdout
    return [r["q"] for r in json.loads(out)]

def rot(lst, k): return lst[k % len(lst):] + lst[:k % len(lst)]

SUR = list("김이박최정강조윤장임한오서신권황안송류전홍고문양손배백허유남심노하곽성차주우구민진나지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용")
GIV = ["민준", "서준", "도윤", "예준", "시우", "하준", "주원", "지호", "지후", "준우", "준서", "건우", "도현", "현우", "지훈", "우진", "선우", "서진", "민재", "현준", "연우", "유준", "정우", "승우", "승현", "시윤", "준혁", "은우", "지환", "승민",
       "지우", "유찬", "윤우", "민성", "준영", "시후", "진우", "지원", "수호", "재윤", "시현", "동현", "재원", "민규", "태윤", "한결", "윤호", "성민", "태민", "준호"]
USED = set()
def names(n, seed):
    out = []; k = seed
    while len(out) < n:
        nm = SUR[(k * 7 + 3) % len(SUR)] + GIV[(k * 11 + seed) % len(GIV)]; k += 1
        if nm in USED: continue
        USED.add(nm); out.append(nm)
    return out

SOC_T = [("GK", "CB"), ("CB", "CDM"), ("LB", "CB"), ("RB", "CB"), ("CB", "RB"), ("CDM", "CM"), ("CM", "CAM"), ("CAM", "ST"), ("LW", "RW"), ("RW", "LW"), ("ST", "LW"),
         ("CM", "CDM"), ("CB", "LB"), ("GK", "CB"), ("ST", "CAM"), ("LW", "ST"), ("RB", "RW"), ("CDM", "CB"), ("CAM", "CM"), ("RW", "ST"), ("LB", "LW"), ("CM", "CB")]
FUT_T = [("골레이로", "픽소"), ("픽소", "아라"), ("아라", "피보"), ("피보", "아라"), ("아라", "픽소"), ("픽소", "골레이로"), ("아라", "피보"), ("피보", "아라"),
         ("아라", "픽소"), ("픽소", "아라"), ("골레이로", "아라"), ("피보", "픽소"), ("아라", "피보"), ("픽소", "아라")]
SOC_FORM = {"4-4-2": ["GK", "LB", "LCB", "RCB", "RB", "LW", "CM", "CM", "RW", "ST", "ST"], "4-3-3": ["GK", "LB", "LCB", "RCB", "RB", "CDM", "CM", "CM", "LW", "ST", "RW"],
            "4-2-3-1": ["GK", "LB", "LCB", "RCB", "RB", "CDM", "CDM", "LW", "CAM", "RW", "ST"]}
FUT_FORM = {"5대5 1-2-1": ["골레이로", "픽소", "아라", "아라", "피보"], "6대6 2-2-1": ["골레이로", "픽소", "픽소", "아라", "아라", "피보"]}
ATTACK = {"soccer": ("ST", "LW", "RW", "CAM"), "futsal": ("피보", "아라")}
HELP = {"soccer": ("CM", "CAM", "LW", "RW", "LB", "RB"), "futsal": ("아라", "픽소")}

# ===================== 다른 팀 (모두가 함께 본다)
WORLD = [  # 꼬리, 이름, 종목, 실력, 지역, 팀원 수, 홈 유니폼, 구장
    ("101", "강북 FC", "soccer", 3, "서울 강북구", 12, "빨강", "강북 구민운동장"),
    ("102", "노을 FC", "soccer", 2, "서울 마포구", 11, "주황", "망원 한강공원 축구장"),
    ("103", "번개 FC", "soccer", 4, "경기 고양시", 13, "검정", "고양 종합운동장 보조구장"),
    ("104", "망원 풋살 FS", "futsal", 3, "서울 마포구", 10, "초록", "망원 실내풋살장"),
    ("105", "판교 풋살 클럽", "futsal", 2, "경기 성남시", 9, "하늘", "판교 테크노밸리 풋살장"),
]
def wtid(tail): return f"7e57fc00-0000-4000-8000-000000000{tail}"
def wuid(tail, k): return f"7e57fc00-0000-4000-8003-0000{int(tail):04d}{k:04d}"
WMEM = {}   # 꼬리 -> [(uid, 이름, pos1)]
RULES = [{"kind": "late", "label": "지각", "amount": 3000}, {"kind": "cancel", "label": "마감 뒤 불참", "amount": 5000}, {"kind": "absent", "label": "말없이 불참", "amount": 10000}]
for ti, (tail, tname, sp, lv, area, n, kit, place) in enumerate(WORLD):
    nm = names(n, 40 + ti * 9); T = SOC_T if sp == "soccer" else FUT_T
    WMEM[tail] = [(wuid(tail, k), nm[k], T[(k + ti) % len(T)][0], T[(k + ti) % len(T)][1]) for k in range(n)]

# 다른 팀 사람이 다른 다른 팀 경기에 용병으로 다녀온 기록 (용병 레벨과 팀 평가가 보이게)
VET = WMEM["102"][3]   # 노을 FC 한 명: 용병 레벨 3 (세 번 와서 모두 별 5개)
world = []
for ti, (tail, tname, sp, lv, area, n, kit, place) in enumerate(WORLD):
    tid = wtid(tail); mem = WMEM[tail]; soc = sp == "soccer"
    tdocs = [{"c": "team", "i": "settings", "x": {"app": "maniball", "teamName": tname, "sport": sp, "since": "{{m:-6}}", "feeMode": "monthly", "fee": 20000 if soc else 15000,
              "cap": 14 if soc else 10, "voteClose": "eve", "voteTime": "21:00", "level": lv, "area": area, "kit": {"home": kit, "away": "흰색"}, "rules": RULES,
              "bank": {"bank": "토스뱅크", "account": "1000-00-0000000", "holder": mem[0][1]}}}]
    cap = 14 if soc else 10
    evs = {
        "om": {"type": "match", "date": "{{d:%d}}" % (4 + ti), "time": ["07:00", "08:00", "19:00", "21:00", "20:00"][ti], "end": ["09:00", "10:00", "21:00", "23:00", "22:00"][ti], "place": place, "opponent": ""},
        "oh": {"type": "scrim" if ti in (1, 4) else "match", "date": "{{d:%d}}" % (2 + ti * 2), "time": ["20:00", "19:30", "07:00", "20:00", "21:00"][ti], "end": ["22:00", "21:30", "09:00", "22:00", "23:00"][ti],
               "place": place, "opponent": "" if ti in (1, 4) else ["하늘 FC", "", "새벽 FC", "합정 FS", ""][ti]},
        # 체험 FC(축구)와 체험 FS(풋살)가 올린 매칭 글에 이 팀이 매칭 신청을 낸다: 같은 날 상대 없는 경기
        "ax": {"type": "match", "date": "{{d:%d}}" % (5 if soc else 6), "time": "08:00" if soc else "21:00", "end": "10:00" if soc else "23:00", "place": place, "opponent": ""},
    }
    for k, e in evs.items():
        e.update(id=k, cap=cap, voteClose="eve", voteTime="21:00", createdAt="{{T:-3:10:00}}")
    # 지난 경기 (용병 기록용)
    evs["op1"] = {"id": "op1", "type": "match", "date": "{{d:%d}}" % (-9 - ti * 3), "time": "08:00", "end": "10:00", "place": place, "opponent": "한강 FC", "cap": cap,
                  "voteClose": "eve", "voteTime": "21:00", "createdAt": "{{T:-%d:10:00}}" % (16 + ti * 3)}
    rsv = {}
    for k, (u, nm, p1, p2) in enumerate(mem):
        ev = {"om": {"s": "yes" if k < n - 2 else "no", "q": 0, "at": "{{T:-1:20:%02d}}" % k}, "oh": {"s": "yes" if k < n - 3 else "no", "q": 0, "at": "{{T:-1:21:%02d}}" % k},
              "ax": {"s": "yes" if k < n - 3 else "no", "q": 0, "at": "{{T:-1:22:%02d}}" % k}, "op1": {"s": "yes" if k < n - 1 else "no", "q": 0, "at": "{{T:-%d:20:%02d}}" % (12 + ti * 3, k)}}
        rsv[u] = ev
        tdocs.append({"c": "rsvp", "i": u, "x": {"profile": {"name": nm, "num": str(k + 1), "pos1": p1, "pos2": p2 if p2 != p1 else ""}, "ev": ev}})
    # 지난 경기 현장 출석. 노을 FC가 아닌 세 팀 경기에 VET 가 용병으로 왔다
    ck = {u: "in" for k, (u, *_r) in enumerate(mem) if k < n - 1}
    guests = {}
    if tail in ("101", "103", "104"):
        gk = "xv" + tail
        guests[gk] = {"name": VET[1], "pos": VET[2], "by": mem[0][0], "at": "{{T:-%d:12:00}}" % (11 + ti * 3), "inCap": True, "ext": {"uid": VET[0], "sub": "노을 FC 팀원, " + VET[2], "app": "vet-" + tail, "fee": 0, "mode": "free"}}
        ck[gk] = "in"
    evs["op1"].update(check=ck, checkAt={u: "07:5%d" % (i % 10) for i, u in enumerate(ck)}, checkDone="{{T:%d:10:10}}" % (-9 - ti * 3), guests=guests,
                      score={"us": 0, "them": 0}, scoredAt="{{T:%d:10:20}}" % (-9 - ti * 3), goals=[])
    for k, e in evs.items(): tdocs.append({"c": "events", "i": k, "x": e})
    slots = [[["LB", "CB"]], [["ST"]], [["CM", "CDM"], ["GK"]], [["아라", "피보"]], [["골레이로"], ["픽소"]]][ti]
    posts = [{"kind": "match", "event": "om", "field": "yes", "kit": kit,
              "memo": ["구장은 우리가 잡았어요. 매너 경기해요", "초보 환영해요. 천천히 즐겁게 차요", "실력 비슷한 팀이면 좋겠어요", "실내 구장이라 비 와도 해요", "퇴근하고 가볍게 차요"][ti]},
             {"kind": "hire", "event": "oh", "field": "yes", "kit": "", "slots": slots,
              "memo": ["수비 한 명 구해요. 경기 끝나고 같이 식사해요", "공격수 한 명 와 주세요", "중원과 골키퍼 구해요", "아라 한 명 구해요. 패스 위주로 차요", "골레이로와 픽소 구해요"][ti],
              "fee_mode": ["split", "free", "pay", "split", "free"][ti], "fee_total": [110000, None, None, 90000, None][ti], "pay_amt": [None, None, 10000, None, None][ti]}]
    rates = [{"event": "op1", "key": "xv" + tail, "user": VET[0], "stars": 5}] if tail in ("101", "103", "104") else []
    # 용병들이 남긴 팀 평가 (3명부터 숫자가 보인다)
    treviews = [{"event": "r%d" % j, "user": WMEM[o][j + 1][0], "manner": [5, 4, 5, 4][j], "prep": [4, 5, 4, 4][j], "good": [["ontime", "kind"], ["gear"], ["kind", "pass"], ["ontime"]][j]}
                for j, o in enumerate([x for x in ("101", "102", "103", "104", "105") if x != tail][:3 if ti != 4 else 2])]
    world.append({"team": tid, "name": tname, "members": [{"u": u, "role": "owner" if k == 0 else "member", "name": nm} for k, (u, nm, *_r) in enumerate(mem)],
                  "docs": tdocs, "posts": posts, "rates": rates, "treviews": treviews})

# ===================== 체험하는 사람이 들어가는 팀
def gen_team(cfg):
    sp = cfg["sport"]; soc = sp == "soccer"; NS = cfg["ns"]; n = cfg["n"]
    nm = names(n, cfg["seed"]); T = SOC_T if soc else FUT_T
    fakes = [f"7e57fc00-0000-4000-{NS}-{i:012d}" for i in range(n)]
    PROF, NAME, ROLE = {}, {}, {}
    for i, u in enumerate(fakes):
        p1, p2 = T[(i + cfg["seed"]) % len(T)]
        PROF[u] = {"name": nm[i], "num": str([7, 10, 4, 1, 2, 11, 5, 3, 8, 6, 14, 19, 15, 17, 21, 22, 16, 12, 23, 13, 18, 20, 27, 24][i % 24]), "pos1": p1, "pos2": p2}
        NAME[u] = nm[i]; ROLE[u] = "member"
    me_role = cfg["me"]
    if me_role == "owner": ROLE[fakes[0]] = "admin"; ROLE[fakes[1]] = "admin"
    elif me_role == "admin": ROLE[fakes[0]] = "owner"; ROLE[fakes[1]] = "admin"
    else: ROLE[fakes[0]] = "owner"; ROLE[fakes[1]] = "admin"
    meName = "체험운영진" if me_role in ("owner", "admin") else "체험팀원"
    PROF[ME] = {"name": meName, "num": "99", "pos1": "CM" if soc else "아라", "pos2": "CDM" if soc else "피보"}; NAME[ME] = meName; ROLE[ME] = me_role
    P = [ME] + fakes
    ADM = [u for u in P if ROLE[u] in ("owner", "admin") and u != ME]
    cap = cfg["cap"]; qn = 4 if soc else 8
    fkey = cfg["fkey"]; FORM = SOC_FORM[fkey] if soc else FUT_FORM[fkey]
    RU = cfg.get("rules") or RULES; AMT = {r["kind"]: r["amount"] for r in RU}; LAB = {r["kind"]: r["label"] for r in RU}
    docs, chat, fines, mom = [], [], [], {}
    rsvp = {u: {} for u in P}
    def doc(c, i, x): docs.append({"c": c, "i": i, "x": x})
    def say(room, u, body, at, kind=None): chat.append({"room": room, "u": u, "name": NAME.get(u, "용병"), "body": body, "kind": kind, "at": at})
    def vote(eid, day, yes, no=(), late=None):
        late = late or {}
        for k, u in enumerate(yes): rsvp[u][eid] = {"s": "late" if u in late else "yes", "q": late.get(u, 0), "at": "{{T:%d:%02d:%02d}}" % (day, 19 + k // 30, (k * 2) % 60)}
        for k, u in enumerate(no): rsvp[u][eid] = {"s": "no", "q": 0, "at": "{{T:%d:21:%02d}}" % (day, k)}
        return list(yes)[:cap]
    def lineup_of(came, late_from, xy=None):
        players = [{"uid": u, "name": NAME[u], "from": late_from.get(u, 1), "pos": [PROF[u]["pos1"], PROF[u]["pos2"]]} for u in came]
        L = {"fkey": fkey, "formation": FORM, "pins": [], "auto": True, "q": node_lineups([{"players": players, "formation": FORM, "qn": qn}])[0]}
        if xy: L["xy"] = xy
        return {"main": L}
    E = {}
    tm = cfg["times"]
    def runs_of(q, late_from):
        n_ = 0
        for u in {x for r in q.values() for x in r.values()}:
            rest = [k for k in range(late_from.get(u, 1), qn + 1) if u not in q[str(k)].values()]
            n_ += sum(1 for k in rest if k + 1 in rest)
        return n_
    def good_pool(base, count, late_of=lambda pool: {}, me_in=True):
        """라인업이 있는 일정: 모든 쿼터 자리가 차고, 쉬는 쿼터가 붙지 않는 참석 명단을 고른다 (명단을 돌려 가며). 체험하는 사람도 되도록 뛴다"""
        best = None
        for r in range(len(P)):
            pool = rot(P, base + r); yes = pool[:count]; late = late_of(pool)
            if me_in and ME not in yes[:cap]: continue
            if ME in late: continue
            players = [{"uid": u, "name": NAME[u], "from": late.get(u, 1), "pos": [PROF[u]["pos1"], PROF[u]["pos2"]]} for u in yes[:cap]]
            q = node_lineups([{"players": players, "formation": FORM, "qn": qn}])[0]
            full = all(len(q[str(k)]) == len(FORM) for k in range(1, qn + 1)); rr = runs_of(q, late)
            score = (full, -rr)
            if best is None or score > best[0]: best = (score, pool)
            if full and rr == 0: break
        return best[1]
    # 지난 경기 4번 (경기 3, 내전 1)
    PAST = cfg["past"]   # (id, 며칠 전, 종류, 상대, 우리, 상대점수)
    ycount = min(n + 1, cap + 2) if soc else len(FORM) * 2 - 2   # 풋살은 한 줄 반쯤 모여 돌아가며 뛴다
    for j, (eid, dd, typ, opp, us, them) in enumerate(PAST):
        has_lu = j >= len(PAST) - 2 and typ == "match"
        pool = good_pool(j * 3 + cfg["seed"] % 5, ycount, me_in=j != 1) if has_lu else rot(P, j * 3 + cfg["seed"] % 5)
        if not has_lu and j != 1 and ME not in pool[:min(ycount, cap)]: pool = [ME] + [u for u in pool if u != ME]   # 체험하는 사람은 지난 경기 대부분에 왔다
        yes = pool[:ycount]; no = pool[ycount:ycount + 2]
        e = {"id": eid, "type": typ, "date": "{{d:%d}}" % dd, "time": tm[0], "end": tm[1], "place": cfg["place"] if typ == "match" else cfg["place2"], "opponent": opp, "cap": cap,
             "voteClose": "eve", "voteTime": "21:00", "createdAt": "{{T:%d:10:00}}" % (dd - 6)}
        going = vote(eid, dd - 3, yes, no)
        ck = {u: ("late" if i == 3 else "absent" if (j == 1 and i == len(going) - 2) else "in") for i, u in enumerate(going)}
        # 출석 시각: 시작 10분 전쯤, 지각은 시작 12분 뒤
        h = int(tm[0][:2]); cat = {u: ("%02d:5%d" % (h - 1, i % 10) if ck[u] == "in" else "%02d:12" % h) for i, u in enumerate(going) if ck[u] != "absent"}
        e.update(check=ck, checkAt=cat, checkDone="{{T:%d:%s}}" % (dd, tm[1][:2] + ":20"))
        came = [u for u in going if ck[u] in ("in", "late")]
        scorers = [u for u in came if PROF[u]["pos1"] in ATTACK[sp]] or came
        helpers = [u for u in came if PROF[u]["pos1"] in HELP[sp]] or came
        goals = []
        for g in range(us):
            s = scorers[(g * 2 + j) % len(scorers)]
            a = next((x for x in rot(helpers, g + j) if x != s), "") if g % 3 != 2 else ""
            goals.append({"uid": s, "assist": a})
        e.update(score={"us": us, "them": them}, scoredAt="{{T:%d:%s}}" % (dd, tm[1][:2] + ":30"), goals=goals)
        if has_lu: e["lineup"] = lineup_of(came, {}); e["lineupAt"] = "{{T:%d:21:30}}" % (dd - 1)
        top = max(came, key=lambda u: sum(1 for g in goals if g["uid"] == u)); second = next(u for u in came if u != top)
        for k, v in enumerate(came[:min(10, len(came))]):
            w = top if v != top and k % 4 != 3 else second
            if w == v: w = came[-1] if came[-1] != v else came[-2]
            mom.setdefault(v, {})[eid] = w
        for u, st in ck.items():
            if st in ("late", "absent"):
                kind = "late" if st == "late" else "absent"
                fines.append(("f-%s-%s" % (eid, u), u, "{{d:%d}}" % dd, eid, kind, dd <= -14, "{{T:%d:%s}}" % (dd, tm[1][:2] + ":25")))
        E[eid] = e
    # 다가오는 일정: su1 (곧, 라인업 있음), su2 (상대 없는 경기, 매칭 글), su3 (훈련이나 내전)
    U = cfg["up"]   # [(id, 며칠 뒤, 종류, 상대)]
    for j, (eid, dd, typ, opp) in enumerate(U):
        lt = (lambda pool: {pool[4]: 2}) if soc else (lambda pool: {})
        uc = cap - 1 if soc else len(FORM) * 2 - 1
        pool = good_pool(5, uc, lt) if j == 0 else rot(P, 5 + j * 4)
        if j == 1 and ME not in pool[:max(4, cap // 2)]: pool = [ME] + [u for u in pool if u != ME]
        e = {"id": eid, "type": typ, "date": "{{d:%d}}" % dd, "time": tm[0] if typ == "match" else tm[2], "end": tm[1] if typ == "match" else tm[3],
             "place": cfg["place"] if typ == "match" else cfg["place2"], "opponent": opp, "cap": cap, "voteClose": "eve", "voteTime": "21:00", "createdAt": "{{T:-%d:10:00}}" % (3 + j)}
        if j == 0:
            late = lt(pool)
            going = vote(eid, -2, pool[:uc], pool[uc:uc + 2], late)
            e["lineup"] = lineup_of(going, late, cfg.get("xy")); e["lineupAt"] = "{{T:-1:22:10}}"
            e["guestOpen"] = True
        elif j == 1: vote(eid, -1, pool[:max(4, cap // 2)], pool[cap // 2:cap // 2 + 2]); e["guestOpen"] = True
        else: vote(eid, 0, pool[:4])
        E[eid] = e
    for k, e in E.items(): doc("events", k, e)
    for i, u in enumerate(P):
        d = {"profile": PROF[u], "agreedAt": "{{T:-60:12:00}}", "ev": rsvp[u]}
        if u == fakes[5] and me_role != "member":
            alt = ("CAM", "ST") if soc else ("피보", "아라")
            d["posReq"] = {"pos1": alt[0], "pos2": alt[1], "more": [], "note": "요즘 공격 쪽이 더 편해요", "at": "{{T:-1:18:00}}", "status": "req"}
        doc("rsvp", u, d)
    for u, m in mom.items(): doc("mvote", u, {"mom": m})
    au = ADM[0]
    for k, (title, body, pin) in enumerate(cfg["notices"]):
        doc("notices", "sn%d" % (k + 1), {"title": title, "body": body, "pinned": pin, "at": "{{T:-%d:21:00}}" % (2 + k * 6), "by": au})
    # 회비 (달마다): 지난 달까지는 거의 다, 이번 달은 절반쯤
    fee = cfg["fee"]; months = ["{{m:%d}}" % k for k in (-2, -1, 0)]; dues = {}
    for mi, m in enumerate(months):
        last = mi == len(months) - 1
        paid = [u for k, u in enumerate(P) if (not last and not (mi == 1 and k % 7 == 4)) or (last and k % 2 == 0)]
        dues[m] = {u: "paid" for u in paid}; dues[m]["_at"] = {u: "{{T:%d:21:%02d}}" % ([-50, -20, -3][mi], k % 60) for k, u in enumerate(paid)}
        doc("dues", "m-" + m, dues[m])
    fd = {}
    for (fid, u, date, eid, kind, paid, at) in fines:
        f = {"uid": u, "date": date, "eventId": eid, "reason": LAB[kind], "amount": AMT[kind], "paid": paid, "paidAt": at if paid else "", "at": at}
        doc("fines", fid, f); fd.setdefault(u, []).append(dict(f, id=fid))
    for u in P:
        doc("mydues", u, {"dues": {"m-" + m: ("paid" if u in dues[m] else "") for m in months}, "paidAt": {"m-" + m: dues[m]["_at"][u] for m in months if u in dues[m]},
                          "fines": fd.get(u, []), "fee": fee, "mode": "monthly"})
    for k, u in enumerate(P):
        doc("contacts", u, {"tel": "", "skip": True, "at": "{{T:-40:12:00}}"} if k % 9 == 6 else {"tel": "0100000%04d" % ((2000 + cfg["seed"] * 50 + k * 13) if u != ME else 99), "at": "{{T:-40:12:00}}"})
    for room, who, body, at in cfg["chat"]:
        u = ME if who == "me" else ADM[0] if who == "a0" else ADM[1] if who == "a1" else P[who]
        if room == "ops" and ROLE[u] not in ("owner", "admin"): continue
        say(room, u, body.replace("{me}", NAME[ME]), at)
    settings = {"app": "maniball", "teamName": cfg["name"], "sport": sp, "since": "{{m:-4}}", "feeMode": "monthly", "fee": fee, "dueDay": "10", "cap": cap, "waitCap": 0,
                "voteClose": "eve", "voteTime": "21:00", "checkBefore": 10, "scrimMin": 20, "scrimDays": 5, "fineFrom": "custom", "fineDays": "2", "fineAp": "pm", "fineHour": "6",
                "joinApproval": False, "level": cfg["level"], "area": cfg["area"], "rulesText": cfg["rulesText"], "rules": RU, "rulesAt": "{{T:-30:20:00}}",
                "kit": {"home": cfg["kit"][0], "away": cfg["kit"][1]}, "bank": {"bank": "카카오뱅크", "account": "3333-00-0000000", "holder": NAME[ADM[0]] if me_role == "member" else NAME[ME]}}
    return {"settings": settings, "members": [{"u": u, "role": ROLE[u], "name": NAME[u]} for u in P], "docs": docs, "chat": chat,
            "posts": cfg.get("posts", []), "treviews": cfg.get("treviews", [])}

RT_SOC = "1. 경기 10분 전까지 와서 몸을 풀어요\n2. 못 오면 투표 마감 전에 불참으로 바꿔요\n3. 회비는 매달 10일까지 내요\n4. 상대 팀과 심판을 존중해요"
RT_FUT = "1. 시작 10분 전까지 와요\n2. 실내화나 풋살화를 신어요\n3. 못 오면 투표 마감 전에 바꿔요\n4. 회비는 매달 10일까지 내요"
W = {t[1]: (wtid(t[0]), t[0]) for t in WORLD}
def wapp(tail, k, pos, status, memo, key, fee=None, due=None, paid=None, acct=""):
    u, nm, p1, _p2 = WMEM[tail][k]
    tname = next(t[1] for t in WORLD if t[0] == tail)
    return {"key": key, "kind": "hire", "user": u, "name": nm, "sub": f"{tname} 팀원, {p1}", "pos": pos, "memo": memo, "status": status, "fee": fee, "due": due, "paid": paid, "acct": acct}
def mapp(tail, ev, memo, key):
    u, nm, *_r = WMEM[tail][0]
    return {"key": key, "kind": "match", "user": u, "from_team": wtid(tail), "from_event": ev, "name": nm, "sub": "", "pos": "", "memo": memo, "status": "pending"}

CFG = [
    dict(name="한강 유나이티드", sport="soccer", me="admin", ns="8010", seed=11, n=20, cap=14, fkey="4-4-2", level=4, area="서울 영등포구", kit=("하늘", "흰색"), fee=25000,
         place="여의도 한강공원 축구장", place2="양화 인조잔디 구장", times=("07:00", "09:00", "20:00", "22:00"),
         past=[("sp1", -24, "match", "구로 FC", 3, 2), ("sp2", -17, "match", "새벽 FC", 1, 1), ("sp3", -10, "scrim", "", 5, 4), ("sp4", -3, "match", "목동 FC", 2, 0)],
         up=[("su1", 3, "match", "번개 FC"), ("su2", 9, "match", ""), ("su3", 6, "training", "")],
         notices=[("이번 주 토요일은 번개 FC와 경기예요", "토요일 7시 여의도예요. 늦지 않게 와 주세요.", True), ("새 유니폼 사이즈를 알려 주세요", "하늘색 새 유니폼을 맞춰요. 대화방에 사이즈를 남겨 주세요.", False)],
         chat=[("all", "a0", "토요일 번개 FC전 라인업 올렸어요", "{{T:-1:22:15}}"), ("all", 4, "확인했어요. 2쿼터부터 갈게요", "{{T:-1:22:30}}"), ("all", 7, "유니폼 사이즈 100이요", "{{T:0:08:05}}"),
               ("ops", "a1", "다음 달 구장 예약은 제가 할게요", "{{T:0:09:00}}"), ("ops", "me", "네, 회비 정산은 제가 맡을게요", "{{T:0:09:10}}")],
         xy={"9": [36, 22], "10": [64, 22]}, posts=[{"kind": "hire", "event": "su1", "slots": [["GK"], ["LB", "LW"]], "memo": "골키퍼와 왼쪽 자리 구해요. 끝나고 같이 아침 먹어요",
         "fee_mode": "split", "fee_total": 120000, "apps": [wapp("103", 1, "GK", "pending", "골키퍼 5년 했어요", "h1a"), wapp("101", 3, "LB/LW", "pay", "왼쪽 다 돼요", "h1b", fee=4000, due="{{t:150}}")]}]),
    dict(name="새벽 축구회", sport="soccer", me="member", ns="8011", seed=23, n=18, cap=14, fkey="4-3-3", level=2, area="서울 송파구", kit=("초록", "흰색"), fee=15000,
         place="잠실 보조경기장", place2="탄천 인조잔디 구장", times=("06:00", "08:00", "06:00", "08:00"), rulesText=RT_SOC,
         past=[("sp1", -22, "match", "성내 FC", 2, 3), ("sp2", -15, "match", "가락 FC", 4, 1), ("sp3", -8, "scrim", "", 3, 3), ("sp4", -1, "match", "문정 FC", 1, 0)],
         up=[("su1", 4, "match", "방이 FC"), ("su2", 11, "match", ""), ("su3", 7, "scrim", "")],
         notices=[("새벽 경기라 주차장이 6시에 열려요", "잠실 보조경기장 주차장은 6시에 열려요. 조금 일찍 와도 기다려야 해요.", True)],
         chat=[("all", "a0", "다음 주 방이 FC 경기 투표 열었어요", "{{T:-2:21:00}}"), ("all", 6, "저는 참석이요", "{{T:-2:21:20}}"), ("all", "me", "저도 갈게요", "{{T:-2:21:40}}")],
         posts=[{"kind": "hire", "event": "su1", "slots": [["ST"]], "memo": "공격수 한 명 구해요", "fee_mode": "free", "apps": [wapp("102", 5, "ST", "yes", "", "h2a")]}]),
    dict(name="판교 직장인 FC", sport="soccer", me="owner", ns="8012", seed=31, n=22, cap=16, fkey="4-2-3-1", level=3, area="경기 성남시", kit=("남색", "흰색"), fee=30000,
         place="판교 탄천 운동장", place2="분당 인조잔디 구장", times=("20:00", "22:00", "20:00", "22:00"), rulesText=RT_SOC,
         past=[("sp1", -27, "match", "분당 FC", 2, 1), ("sp2", -20, "match", "수지 FC", 0, 2), ("sp3", -13, "scrim", "", 6, 5), ("sp4", -6, "match", "야탑 FC", 3, 3)],
         up=[("su1", 2, "match", "정자 FC"), ("su2", 8, "match", ""), ("su3", 5, "scrim", "")],
         notices=[("다음 달부터 회비가 3만 원이에요", "구장비가 올라서 다음 달부터 회비를 3만 원으로 바꿔요.", True), ("수요일 내전 인원 모아요", "수요일 저녁 내전 투표 열었어요.", False)],
         chat=[("all", "me", "정자 FC전 라인업 올렸어요. 확인해 주세요", "{{T:-1:21:00}}"), ("all", 8, "확인했어요", "{{T:-1:21:10}}"), ("all", 12, "퇴근하고 바로 갈게요", "{{T:0:12:30}}"),
               ("ops", "a0", "구장 예약 확정됐어요", "{{T:0:10:00}}"), ("ops", "me", "고마워요. 회비 공지 올릴게요", "{{T:0:10:05}}")],
         posts=[{"kind": "hire", "event": "su1", "slots": [["CB"], ["CM", "CDM"]], "memo": "수비와 중원 한 명씩 구해요. 교통비 드려요", "fee_mode": "pay", "pay_amt": 10000,
                 "apps": [wapp("101", 2, "CB", "pending", "센터백 주로 봐요", "h3a", acct="토스뱅크 1000-00-0000001"), wapp("102", 3, "CM/CDM", "pending", "중원 어디든 괜찮아요", "h3b", acct="카카오뱅크 3333-00-0000002")]}]),
    dict(name="일요 조기축구회", sport="soccer", me="member", ns="8013", seed=43, n=20, cap=14, fkey="4-4-2", level=2, area="경기 고양시", kit=("빨강", "검정"), fee=10000,
         place="일산 호수공원 구장", place2="고양 종합운동장 보조구장", times=("07:00", "09:00", "07:00", "09:00"), rulesText=RT_SOC,
         past=[("sp1", -28, "match", "주엽 FC", 1, 0), ("sp2", -21, "match", "백석 FC", 2, 2), ("sp3", -14, "scrim", "", 4, 2), ("sp4", -7, "match", "화정 FC", 3, 1)],
         up=[("su1", 5, "match", "탄현 FC"), ("su2", 12, "match", ""), ("su3", 9, "scrim", "")],
         notices=[("겨울에는 8시에 시작해요", "다음 달부터는 날이 추워서 8시에 시작해요.", True)],
         chat=[("all", "a0", "이번 주도 많이 와 주세요", "{{T:-1:20:00}}"), ("all", 9, "참석 눌렀어요", "{{T:-1:20:30}}")]),
    dict(name="금요 풋살", sport="futsal", me="member", ns="8015", seed=59, n=12, cap=10, fkey="5대5 1-2-1", level=2, area="서울 성동구", kit=("보라", "흰색"), fee=15000,
         place="성수 실내풋살장", place2="성수 실내풋살장", times=("21:00", "23:00", "21:00", "23:00"), rulesText=RT_FUT, rules=[{"kind": "late", "label": "지각", "amount": 2000}, {"kind": "cancel", "label": "마감 뒤 불참", "amount": 5000}, {"kind": "absent", "label": "말없이 불참", "amount": 10000}],
         past=[("sp1", -21, "match", "왕십리 FS", 6, 4), ("sp2", -14, "match", "뚝섬 FS", 3, 5), ("sp3", -7, "scrim", "", 8, 7), ("sp4", -2, "match", "서울숲 FS", 5, 2)],
         up=[("su1", 3, "match", "옥수 FS"), ("su2", 10, "match", ""), ("su3", 6, "scrim", "")],
         notices=[("금요일 9시, 늦으면 지각이에요", "9시 정각에 시작해요. 실내화 꼭 챙겨요.", True)],
         chat=[("all", "a0", "이번 금요일 옥수 FS랑 해요", "{{T:-1:20:00}}"), ("all", 3, "갑니다", "{{T:-1:20:10}}"), ("all", "me", "저도요", "{{T:-1:20:40}}")]),
    dict(name="강남 풋살 크루", sport="futsal", me="admin", ns="8016", seed=67, n=13, cap=12, fkey="6대6 2-2-1", level=4, area="서울 강남구", kit=("주황", "흰색"), fee=20000,
         place="강남 실내풋살장", place2="역삼 풋살파크", times=("20:00", "22:00", "20:00", "22:00"), rulesText=RT_FUT,
         past=[("sp1", -25, "match", "논현 FS", 7, 3), ("sp2", -18, "match", "선릉 FS", 4, 4), ("sp3", -11, "scrim", "", 9, 8), ("sp4", -4, "match", "삼성 FS", 5, 6)],
         up=[("su1", 2, "match", "역삼 FS"), ("su2", 8, "match", ""), ("su3", 5, "scrim", "")],
         notices=[("12월 회식은 둘째 주 토요일", "12월 회식은 둘째 주 토요일 저녁이에요.", True), ("신입 환영해요", "이번 달 새로 온 두 분 환영해요.", False)],
         chat=[("all", "a0", "역삼 FS전 6대6으로 해요", "{{T:-1:21:00}}"), ("all", 5, "확인했어요", "{{T:-1:21:20}}"), ("ops", "me", "구장비 정산했어요", "{{T:0:11:00}}"), ("ops", "a1", "고마워요", "{{T:0:11:05}}")],
         posts=[{"kind": "hire", "event": "su1", "slots": [["골레이로"]], "memo": "골레이로 한 명 구해요", "fee_mode": "free", "apps": [wapp("105", 0, "골레이로", "pending", "골레이로만 해요", "h6a")]}]),
]
for c in CFG: c.setdefault("rulesText", RT_SOC if c["sport"] == "soccer" else RT_FUT)

# 체험 FS (풋살, 운영진): 체험 FC 다음으로 자세한 풋살 팀. 매칭 글에 다른 팀 두 곳이 신청
FS = dict(name="체험 FS", sport="futsal", me="owner", ns="8014", seed=51, n=14, cap=12, fkey="5대5 1-2-1", level=3, area="서울 마포구", kit=("노랑", "검정"), fee=15000,
          place="망원 실내풋살장", place2="합정 풋살파크", times=("21:00", "23:00", "20:00", "22:00"), rulesText=RT_FUT,
          past=[("sp1", -23, "match", "연남 FS", 5, 3), ("sp2", -16, "match", "상수 FS", 2, 4), ("sp3", -9, "scrim", "", 7, 6), ("sp4", -2, "match", "합정 FS", 6, 5)],
          up=[("su1", 3, "match", "성산 FS"), ("su2", 6, "match", ""), ("su3", 8, "scrim", "")],
          notices=[("실내화 꼭 챙겨 주세요", "망원 실내풋살장은 실내화나 풋살화만 들어갈 수 있어요.", True), ("이번 달 회비 1만 5천 원", "이번 달 회비는 10일까지 보내 주세요.", False)],
          chat=[("all", "me", "성산 FS전 라인업 올렸어요. 5대5로 돌아가며 뛰어요", "{{T:-1:22:00}}"), ("all", 2, "확인했어요", "{{T:-1:22:05}}"), ("all", 6, "공 챙겨 갈게요", "{{T:0:09:30}}"),
                ("ops", "a0", "토요일 경기 상대 구해야 해요. 매칭 글 올렸어요", "{{T:0:10:00}}"), ("ops", "me", "네, 신청 오면 같이 봐요", "{{T:0:10:10}}")],
          posts=[{"kind": "match", "event": "su2", "field": "yes", "kit": "노랑", "memo": "망원 실내풋살장 잡아 뒀어요. 즐겁게 차요",
                  "apps": [mapp("104", "ax", "같은 마포라 가까워요. 좋아요", "m1a"), mapp("105", "ax", "실력 비슷하면 좋겠어요", "m1b")]},
                 {"kind": "hire", "event": "su1", "slots": [["피보"], ["아라", "픽소"]], "memo": "피보와 아라 구해요. 구장비 나눠요", "fee_mode": "split", "fee_total": 80000,
                  "apps": [wapp("104", 2, "피보", "pending", "앞에서 잘 버텨요", "h5a"), wapp("105", 4, "아라/픽소", "yes", "", "h5b", fee=6500, paid="{{t:-300}}")]}],
          treviews=[{"event": "sp1", "user": WMEM["101"][6][0], "manner": 5, "prep": 5, "good": ["ontime", "kind"]}, {"event": "sp2", "user": WMEM["103"][7][0], "manner": 4, "prep": 5, "good": ["gear"]},
                    {"event": "sp4", "user": WMEM["104"][5][0], "manner": 5, "prep": 4, "good": ["kind", "pass"]}])

teams = []
main = json.loads(subprocess.run(["python3", os.path.join(HERE, "seed_coherent.py"), "demojson"], capture_output=True, text=True, check=True).stdout)
# 체험 FC: 매칭 글(su3, 상대 없음)에 강북 FC, 번개 FC가 신청. 구인 글(su2)에 다른 팀 사람 셋이 신청(기다림, 입금 기다림, 확정)
main["posts"] = [{"kind": "match", "event": "su3", "field": "yes", "kit": "파랑", "memo": "상암 보조구장 잡아 뒀어요. 매너 경기해요",
                  "apps": [mapp("101", "ax", "토요일 아침 좋아요. 구장 근처예요", "m0a"), mapp("103", "ax", "실력 맞춰서 즐겁게 해요", "m0b")]},
                 {"kind": "hire", "event": "su2", "slots": [["CB"], ["ST", "LW"], ["GK"]], "memo": "수비, 공격, 골키퍼 구해요. 끝나고 같이 아침 먹어요", "fee_mode": "split", "fee_total": 140000,
                  "apps": [{**wapp("102", 3, "CB", "pending", "센터백 주로 봐요. 레벨 확인해 주세요", "h0a")},
                           wapp("101", 5, "ST/LW", "sent", "공격 어디든 좋아요", "h0b", fee=4500, due="{{t:120}}", paid="{{t:-20}}"),
                           wapp("104", 0, "GK", "yes", "", "h0c", fee=4500, paid="{{t:-600}}")]}]
main["treviews"] = [{"event": "sp1", "user": WMEM["102"][6][0], "manner": 5, "prep": 4, "good": ["ontime", "gear"]}, {"event": "sp2", "user": WMEM["103"][4][0], "manner": 4, "prep": 4, "good": ["kind"]},
                    {"event": "sp5", "user": WMEM["101"][7][0], "manner": 5, "prep": 5, "good": ["ontime", "pass"]}]
teams.append(main)
teams.append(gen_team(FS))
for c in CFG: teams.append(gen_team(c))

# 확정된 용병(yes)과 입금 확인 중(sent)이 아닌 확정은 일정 용병 명단에 들어간다 (x_seat와 같은 모양)
def seat(team, post):
    for a in post.get("apps", []):
        if a["kind"] != "hire" or a["status"] != "yes": continue
        ev = next(d for d in team["docs"] if d["c"] == "events" and d["i"] == post["event"])
        g = ev["x"].setdefault("guests", {})
        g["{{appx:%s}}" % a["key"]] = {"name": a["name"], "pos": a["pos"].split("/")[0], "by": ME if team["members"][0]["u"] == ME else team["members"][1]["u"], "at": "{{T:-1:12:00}}", "inCap": True,
                                       "ext": {"uid": a["user"], "sub": a["sub"], "app": "{{app:%s}}" % a["key"], "fee": a.get("fee") or 0, "mode": post.get("fee_mode", "free")}}
for t in teams:
    for p in t["posts"]: seat(t, p)

# ===================== 내 용병 신청 기록 (체험하는 사람마다 따로 만드는 팀. 글은 닫혀 있다)
def mine_team(name, sp, area, lv, kit, place, NS, evs, posts, bank):
    mem = [(f"7e57fc00-0000-4000-{NS}-{i:012d}", nm) for i, nm in enumerate(names(8, int(NS[-2:])))]
    soc = sp == "soccer"; T = SOC_T if soc else FUT_T
    docs = [{"c": "team", "i": "settings", "x": {"app": "maniball", "teamName": name, "sport": sp, "since": "{{m:-8}}", "feeMode": "monthly", "fee": 20000, "cap": 14 if soc else 10,
             "voteClose": "eve", "voteTime": "21:00", "level": lv, "area": area, "kit": {"home": kit, "away": "흰색"}, "rules": RULES, "bank": bank}}]
    for k, (u, nm) in enumerate(mem):
        docs.append({"c": "rsvp", "i": u, "x": {"profile": {"name": nm, "num": str(k + 3), "pos1": T[k][0], "pos2": T[k][1]}, "ev": {e["id"]: {"s": "yes", "q": 0, "at": "{{T:%s:20:%02d}}" % (e["_vd"], k)} for e in evs}}})
    for e in evs:
        x = {k: v for k, v in e.items() if not k.startswith("_")}
        x.update(place=place, cap=14 if soc else 10, voteClose="eve", voteTime="21:00")
        docs.append({"c": "events", "i": e["id"], "x": x})
    return {"name": name, "members": [{"u": u, "role": "owner" if k == 0 else "member", "name": nm} for k, (u, nm) in enumerate(mem)], "docs": docs, "posts": posts}
MEAPP = lambda key, pos, status, **kw: {"key": key, "kind": "hire", "user": ME, "name": "체험운영진", "sub": "체험 FC 팀원, CM", "pos": pos, "memo": kw.get("memo", ""), "status": status,
                                        "fee": kw.get("fee"), "due": kw.get("due"), "paid": kw.get("paid"), "acct": kw.get("acct", ""), "rated": kw.get("rated")}
def guest(key, pos, fee, mode, came):
    return {"{{appx:%s}}" % key: {"name": "체험운영진", "pos": pos, "by": "", "at": "{{T:-3:12:00}}", "inCap": True,
                                  "ext": {"uid": ME, "sub": "체험 FC 팀원, CM", "app": "{{app:%s}}" % key, "fee": fee, "mode": mode}}}
sky_evs = [
    {"id": "k1", "type": "match", "date": "{{d:-4}}", "time": "08:00", "end": "10:00", "opponent": "마포 FC", "createdAt": "{{T:-12:10:00}}", "_vd": -7,
     "guests": guest("k1", "CM", 5000, "split", True), "check": {"{{appx:k1}}": "in"}, "checkDone": "{{T:-4:10:10}}", "score": {"us": 2, "them": 1}, "goals": []},
    {"id": "k2", "type": "match", "date": "{{d:-11}}", "time": "08:00", "end": "10:00", "opponent": "용산 FC", "createdAt": "{{T:-19:10:00}}", "_vd": -14,
     "guests": guest("k2", "CDM", 0, "free", True), "check": {"{{appx:k2}}": "in"}, "checkDone": "{{T:-11:10:10}}", "score": {"us": 1, "them": 1}, "goals": []},
    {"id": "k3", "type": "scrim", "date": "{{d:4}}", "time": "19:00", "end": "21:00", "opponent": "", "createdAt": "{{T:-3:10:00}}", "_vd": -2, "guests": guest("k3", "CM", 0, "free", False)},
]
for e in sky_evs[:2]: e["goals"] = [{"uid": "7e57fc00-0000-4000-8021-%012d" % g, "assist": ""} for g in range(e["score"]["us"])]
dawn_evs = [
    {"id": "w1", "type": "match", "date": "{{d:6}}", "time": "21:00", "end": "23:00", "opponent": "홍대 FS", "createdAt": "{{T:-2:10:00}}", "_vd": -1},
    {"id": "w2", "type": "match", "date": "{{d:9}}", "time": "21:00", "end": "23:00", "opponent": "", "createdAt": "{{T:-2:11:00}}", "_vd": -1},
]
mine = [
    mine_team("하늘 FC", "soccer", "서울 용산구", 3, "하늘", "용산 가족공원 구장", "8021", sky_evs,
              [{"kind": "hire", "event": "k1", "state": "closed", "slots": [["CM", "CDM"]], "fee_mode": "split", "fee_total": 130000, "apps": [MEAPP("k1", "CM/CDM", "yes", fee=5000, paid="{{T:-5:20:00}}")]},
               {"kind": "hire", "event": "k2", "state": "closed", "slots": [["CDM"]], "fee_mode": "free", "apps": [MEAPP("k2", "CDM", "yes", rated={"manner": 5, "prep": 4, "same": "same", "good": ["ontime", "kind"]})]},
               {"kind": "hire", "event": "k3", "state": "closed", "slots": [["CM"]], "fee_mode": "free", "apps": [MEAPP("k3", "CM", "yes", memo="중원 다 돼요")]}],
              {"bank": "국민은행", "account": "000000-00-000000", "holder": "하늘FC"}),
    mine_team("새벽 풋살", "futsal", "서울 마포구", 2, "검정", "홍대 실내풋살장", "8022", dawn_evs,
              [{"kind": "hire", "event": "w1", "state": "closed", "slots": [["아라"]], "fee_mode": "split", "fee_total": 70000, "apps": [MEAPP("w1", "아라", "pay", fee=6000, due="{{t:170}}")]},
               {"kind": "hire", "event": "w2", "state": "closed", "slots": [["피보"]], "fee_mode": "free", "apps": [MEAPP("w2", "피보", "no", memo="피보 자리 원해요")]}],
              {"bank": "카카오뱅크", "account": "3333-00-0000003", "holder": "새벽풋살"}),
]
# 다른 팀 공유 글에 낸 기다리는 신청 (그 팀은 아직 안 정함): 노을 FC 구인 글(ST)
pending_world = {"team": wtid("102"), "event": "oh", "pos": "ST", "memo": "공격수 자리 비면 불러 주세요"}

pack_teams = []
for t in teams:
    pack_teams.append(t)
out = ["-- 체험 원본 묶음 (seed_demo.py 로 만듦). demo.sql 뒤에 실행한다", "begin;",
       f"insert into {SCH}.demo_pack (k, pack, refreshed_on) values ('teams', {Q(J(pack_teams))}::jsonb, null), ('world', {Q(J(world))}::jsonb, null), ('mine', {Q(J({'teams': mine, 'pending': pending_world}))}::jsonb, null)",
       "  on conflict (k) do update set pack = excluded.pack, refreshed_on = null;",
       f"delete from {SCH}.demo_pack where k = 'team';",
       "commit;"]
print("\n".join(out))
