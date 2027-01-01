#!/usr/bin/env bash
# 앱은 켜지면 키체인을 읽고 게스트로 가입한다. 러너 시뮬레이터의 키체인이 답하지 않으면 기록을 남기고 다시 켠다.
set -euo pipefail

udid=$1 out=$2 requests=$3
bundle=com.gangeunzzang.moneyminder

for try in 1 2 3; do
  for _ in $(seq 45); do
    if grep -q '^POST /api/v1/users/signup' "$requests"; then
      echo "키체인 응답 확인 (${try}번째)"
      exit 0
    fi
    sleep 2
  done

  echo "::warning::게스트 가입 요청이 없다 (${try}번째). 시뮬레이터를 다시 켠다"
  app=$(xcrun simctl spawn "$udid" launchctl list | awk -v b="$bundle" 'index($3, b) { print $1; exit }') || true
  for pid in $app $(pgrep -f 'RuntimeRoot/usr/libexec/securityd' || true); do
    [[ "$pid" =~ ^[0-9]+$ ]] && sudo sample "$pid" 2 -file "$out/sample-${try}-${pid}.txt" > /dev/null 2>&1 || true
  done
  xcrun simctl shutdown "$udid"
  xcrun simctl boot "$udid"
  xcrun simctl bootstatus "$udid" -b > /dev/null
  xcrun simctl launch "$udid" "$bundle"
done

echo '::error::시뮬레이터를 세 번 켜도 게스트 가입 요청이 없다'
exit 1
