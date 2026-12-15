#!/usr/bin/env bash
# 사용: app-release-notes.sh <이전 태그(없으면 빈 값)> <대상 커밋>
# 환경: VERSION BUILD RUN_URL GITHUB_REPOSITORY GITHUB_SERVER_URL
set -eo pipefail

prev="${1:-}"
target="$2"
repo_url="${GITHUB_SERVER_URL:-https://github.com}/${GITHUB_REPOSITORY}"

if [ -n "$prev" ]; then
  range="$prev..$target"
else
  range="$target"
fi

declare -a feat=() fix=() other=()
while IFS= read -r subject; do
  [ -z "$subject" ] && continue
  line=$(printf '%s' "$subject" | sed -E "s@\(#([0-9]+)\)@([#\1](${repo_url}/pull/\1))@g")
  case "$subject" in
    feat:*|feat\(*) feat+=("- ${line#feat: }") ;;
    fix:*|fix\(*) fix+=("- ${line#fix: }") ;;
    *) other+=("- $(printf '%s' "$line" | sed -E 's/^[a-z]+(\([^)]*\))?: //')") ;;
  esac
done < <(git log --no-merges --format='%s' "$range" -- mobile .github/workflows/app-store-release.yml)

section() {
  local title="$1"; shift
  [ "$#" -eq 0 ] && return 0
  printf '\n### %s\n' "$title"
  printf '%s\n' "$@"
}

cat <<EOF
## 머니마인더 iOS ${VERSION} (${BUILD})

TestFlight 내부 테스트에 올렸다. 아이폰 TestFlight 앱에서 「머니마인더」를 열고 업데이트하면 된다. Apple 처리가 끝나기까지 10~30분 걸린다.
EOF

if [ "${#feat[@]}" -eq 0 ] && [ "${#fix[@]}" -eq 0 ] && [ "${#other[@]}" -eq 0 ]; then
  printf '\n앱 코드 변경 없음 (다시 빌드만 했다).\n'
else
  section "새 기능" "${feat[@]+"${feat[@]}"}"
  section "고친 것" "${fix[@]+"${fix[@]}"}"
  section "그 밖의 변경" "${other[@]+"${other[@]}"}"
fi

printf '\n---\n'
if [ -n "$prev" ]; then
  printf -- '- 이전 출시: [%s](%s/releases/tag/%s) · [전체 비교](%s/compare/%s...%s)\n' \
    "$prev" "$repo_url" "$(printf '%s' "$prev" | sed 's/+/%2B/g')" "$repo_url" "$(printf '%s' "$prev" | sed 's/+/%2B/g')" "$target"
fi
printf -- '- 커밋: [%s](%s/commit/%s)\n' "${target:0:7}" "$repo_url" "$target"
[ -n "${RUN_URL:-}" ] && printf -- '- 빌드 · 제출 기록: [Actions 실행](%s)\n' "$RUN_URL"
exit 0
