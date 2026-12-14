#!/usr/bin/env bash
# 매니볼 배포 스크립트
#   tools/release.sh test     지금 main을 체험판(테스트) 사이트에 올린다. 테스트용 Supabase를 쓴다 (tools/stage.env).
#                             체험판은 운영과 따로 둔 저장소(maniball-demo)에 올린다 (2026-12-14). 운영 저장소에는 test/ 폴더를 두지 않는다
#   tools/release.sh approve  지금 테스트 사이트에 올라간 버전을 "승인"으로 표시한다 (approved 브랜치)
#   tools/release.sh prod     승인된 버전이 운영과 다르면 운영 사이트(/MANIBALL/)에 올린다. 예전 test/ 폴더가 남아 있으면 지운다
# 올리기 전에 결과물을 검사한다: 운영 결과물에 체험판 주소나 테스트 서버 값이, 체험판 결과물에 운영 주소나 운영 서버 값이 있으면 멈춘다
# 운영 서버(Supabase)용 SQL이 새로 생겼으면 알려만 준다. SQL은 사람이 Supabase SQL 편집기에서 직접 실행한다
set -euo pipefail
cd "$(dirname "$0")/.."
REPO=$(pwd); GHP=${GHP:-/var/tmp/ghp}; MODE=${1:-}
# 원격 브랜치 값은 ls-remote와 FETCH_HEAD로 읽는다 (클론마다 fetch 설정이 달라도 같게 동작)
rref() { git ls-remote origin "refs/heads/$1" | cut -f1; }
if [ ! -e "$GHP/.git" ]; then git fetch -q origin gh-pages && git worktree add -q --detach "$GHP" FETCH_HEAD; fi
git -C "$GHP" fetch -q origin gh-pages && git -C "$GHP" reset -q --hard FETCH_HEAD
publish() { # $1: 빌드 폴더, $2: 대상 폴더 (그 안의 .git, .nojekyll, assets 는 남긴다)
  local src=$1 dst=$2; mkdir -p "$dst"
  # assets/ 는 지우지 않는다: 브라우저에 남은 예전 화면(최대 10분 캐시)이 예전 스크립트를 못 찾아 빈 화면이 되지 않게
  find "$dst" -mindepth 1 -maxdepth 1 ! -name .git ! -name .nojekyll ! -name assets -exec rm -rf {} +
  cp -r "$src"/. "$dst"/; touch "$dst/.nojekyll"
}
# 메인과 체험판이 서로를 부르지 않는지 결과물 검사 (2026-12-14)
PROD_SB=$(sed -n 's/.*SUPABASE_URL = "https:\/\/\([^.]*\)\..*/\1/p' src/config.js)
PROD_BASE=$(sed -n 's/.*SITE_BASE = "\([^"]*\)".*/\1/p' src/config.js)
TEST_SB=$(sed -n 's/^VITE_SUPABASE_URL=https:\/\/\([^.]*\)\..*/\1/p' tools/stage.env)
TEST_BASE=$(sed -n 's/^VITE_SITE_BASE=//p' tools/stage.env)
[ -n "$PROD_SB" ] && [ -n "$PROD_BASE" ] && [ -n "$TEST_SB" ] && [ -n "$TEST_BASE" ] || { echo "운영, 체험판 주소 값을 읽지 못했어요"; exit 1; }
check_dist() { # $1: 빌드 폴더, $2: live | test
  local bad
  if [ "$2" = live ]; then bad=$(grep -rlF -e "$TEST_SB" -e "$TEST_BASE" -e "maniball-demo" -e "/test/v2" "$1" || true); grep -qF "\"base\":\"$PROD_BASE\"" "$1/v2/maint-config.js" || bad="$bad maint-config(base)"
  else bad=$(grep -rlF -e "$PROD_SB" -e "$PROD_BASE" "$1" || true); grep -qF "\"base\":\"$TEST_BASE\"" "$1/v2/maint-config.js" || bad="$bad maint-config(base)"; fi
  [ -z "${bad// /}" ] || { echo "결과물 검사 실패($2): 다른 사이트 값이 들어 있어요: $bad"; exit 1; }
  echo "결과물 검사 통과($2)"
}
DEMO=${DEMO:-/var/tmp/ghp-demo}; DEMO_REMOTE=${DEMO_REMOTE:-https://github.com/smok1031/maniball-demo.git}
case "$MODE" in
  test)
    [ -f tools/stage.env ] || { echo "tools/stage.env 가 없어요 (테스트용 Supabase 주소와 공개 키, 체험판 주소)"; exit 1; }
    set -a; . tools/stage.env; set +a
    VITE_STAGE=test npm run build >/dev/null
    check_dist dist test
    [ -e "$DEMO/.git" ] || git clone -q "$DEMO_REMOTE" "$DEMO"
    git -C "$DEMO" fetch -q origin
    if git -C "$DEMO" ls-remote --exit-code -q origin refs/heads/gh-pages >/dev/null; then git -C "$DEMO" checkout -q -B gh-pages FETCH_HEAD 2>/dev/null || git -C "$DEMO" checkout -q -B gh-pages origin/gh-pages; else git -C "$DEMO" checkout -q --orphan gh-pages; fi
    publish dist "$DEMO"
    # 시안 둘러보기(test/sian)는 2026-12-03에 사이트에서 뺐다. 원본은 design/sian-view 에 남아 있다
    sha=$(git rev-parse --short HEAD)
    echo "$sha" > "$DEMO/version.txt"
    git -C "$DEMO" add -A && git -C "$DEMO" commit -q -m "체험판: $sha" && git -C "$DEMO" push -q origin HEAD:gh-pages
    git push -q -f origin HEAD:refs/heads/testing
    echo "체험판에 올림: $sha ($TEST_BASE)" ;;
  approve)
    t=$(rref testing); [ -n "$t" ] || { echo "테스트에 올린 버전이 없어요"; exit 1; }
    git push -q -f origin "$t:refs/heads/approved"; echo "승인: ${t:0:7}" ;;
  prod)
    a=$(rref approved); l=$(rref live)
    [ -n "$a" ] || { echo "승인된 버전이 없어요"; exit 0; }
    [ "$a" != "$l" ] || { echo "새로 승인된 버전이 없어요. 운영은 그대로예요"; exit 0; }
    git fetch -q origin approved; [ -z "$l" ] || git fetch -q origin live
    tmp=$(mktemp -d); git worktree add -q --detach "$tmp" "$a"
    (cd "$tmp" && ln -s "$REPO/node_modules" node_modules && npm run build >/dev/null)
    check_dist "$tmp/dist" live
    publish "$tmp/dist" "$GHP" # 예전 test/ 폴더도 여기서 지워진다 (2026-12-14, 체험판은 따로 둔 저장소)
    echo "${a:0:7}" > "$GHP/version.txt"
    git -C "$GHP" add -A && git -C "$GHP" commit -q -m "운영 배포: ${a:0:7}" && git -C "$GHP" push -q origin HEAD:gh-pages
    sql=$( [ -n "$l" ] && git diff --name-only "$l" "$a" -- 'supabase/update-*.sql' || true )
    git push -q -f origin "$a:refs/heads/live"; git worktree remove --force "$tmp"
    echo "운영에 올림: ${a:0:7}"; [ -z "$sql" ] || echo "운영 Supabase에서 실행할 SQL: $sql" ;;
  *) echo "사용법: tools/release.sh test | approve | prod"; exit 1 ;;
esac
