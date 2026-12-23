#!/usr/bin/env bash
# 켜고 20초 뒤에도 살아 있는지 본다. 죽었으면 크래시 기록을 남긴다.
set -euo pipefail

udid=$1 app=$2 out=$3 name=$4
bundle=com.gangeunzzang.moneyminder
reports="$HOME/Library/Logs/DiagnosticReports"

mkdir -p "$out"
xcrun simctl bootstatus "$udid" -b
xcrun simctl install "$udid" "$app"
touch "$out/started"
xcrun simctl launch "$udid" "$bundle" || true
sleep 20
xcrun simctl io "$udid" screenshot "$out/$name-launch.png"

if xcrun simctl spawn "$udid" launchctl list | grep -q "UIKitApplication:$bundle"; then
  echo "$name: 켜져 있다"
  exit 0
fi

echo "::error::$name: 켜지자마자 꺼졌다"
sleep 20
find "$reports" -name '*.ips' -newer "$out/started" -exec cp {} "$out/" \;
grep -hoE 'UIScene[^"]{0,200}|_?UIApplicationEvaluateRuntimeIssue[A-Za-z]*|"termination" : \{[^}]*\}|"exception" : \{[^}]*\}' "$out"/*.ips | sort -u || true
exit 1
