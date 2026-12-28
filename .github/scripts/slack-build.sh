#!/usr/bin/env bash
# slack-build.sh start|ok|error — 백엔드 알림(SlackMessage.java)과 같은 모양으로 보낸다.
set -euo pipefail

case "$1" in
  start) color="#667085"; title="이미지 빌드 시작" ;;
  ok)    color="#12B76A"; title="이미지 빌드 완료" ;;
  error) color="#D92D20"; title="이미지 빌드 실패" ;;
  *)     echo "사용법: $0 start|ok|error" >&2; exit 2 ;;
esac
[[ -n "${SLACK_WEBHOOK_URL:-}" ]] || exit 0

repo_url="$GITHUB_SERVER_URL/$GITHUB_REPOSITORY"
elapsed=""
if [[ "$1" != start && -n "${START_TIME:-}" ]]; then
  seconds=$(( $(date +%s) - START_TIME ))
  elapsed="$(( seconds / 60 ))분 $(( seconds % 60 ))초"
fi

payload="$(jq -n \
  --arg result "$1" --arg color "$color" --arg title "$title" --arg elapsed "$elapsed" \
  --arg message "${COMMIT_MESSAGE:-}" --arg sha "${GITHUB_SHA::7}" \
  --arg commit_url "$repo_url/commit/$GITHUB_SHA" \
  --arg run_url "$repo_url/actions/runs/$GITHUB_RUN_ID" \
  --arg time "$(TZ=Asia/Seoul date '+%F %T KST')" '
  def escaped: gsub("&"; "&amp;") | gsub("<"; "&lt;") | gsub(">"; "&gt;");
  def text($t): {type: "mrkdwn", verbatim: true, text: $t};
  def field($name; $value): text("*\($name)*\n\($value)");
  (($message | split("\n")[0] // "") | if . == "" then "수동 실행" else .[:200] end | escaped) as $summary
  | {attachments: [{
      color: $color,
      fallback: "[MoneyMinder] \($title)",
      blocks: [
        {type: "section", text: text("*\($title)*\n\($summary)")},
        {type: "section", fields: (
          [field("커밋"; "<\($commit_url)|\($sha)>"), field("로그"; "<\($run_url)|실행 기록>")]
          + (if $elapsed != "" then [field("소요 시간"; $elapsed)] else [] end)
          + (if $result == "error" then [field("서비스 상태"; "기존 버전 유지")] else [] end))},
        {type: "context", elements: [text("GitHub Actions  |  \($time)")]}
      ]}]}')"

curl -sS -f -m 10 -o /dev/null -H 'Content-type: application/json' --data "$payload" "$SLACK_WEBHOOK_URL" \
  || echo "::warning::Slack 빌드 알림을 보내지 못했다"
