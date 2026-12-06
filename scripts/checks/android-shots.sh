#!/usr/bin/env bash
# Runs inside android-emulator-runner (android-sim.yml): opens each page in the emulator's real Chrome and saves two
# screenshots per page (top, and one screen further down) into shots/. Never fails the run.
# Usage: BASE=https://site PATHS="/ /gpu" bash scripts/checks/android-shots.sh
set -u
mkdir -p shots
adb wait-for-device
# Chrome's first-run screens would cover the page: a command-line file turns them off (google_apis images allow adb root).
adb root >/dev/null 2>&1 || true
adb shell 'echo "chrome --disable-fre --no-first-run --no-default-browser-check" > /data/local/tmp/chrome-command-line'
adb shell chmod 755 /data/local/tmp/chrome-command-line
adb shell am set-debug-app --persistent com.android.chrome || true
# Android 13+ asks Chrome's «notifications» question on the first page: grant it up front so no dialog covers the shots.
adb shell pm grant com.android.chrome android.permission.POST_NOTIFICATIONS || true
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
adb shell wm size; adb shell wm density
i=0
for p in $PATHS; do
  i=$((i+1))
  name=$(printf "%02d" "$i")$(echo "$p" | tr '/?=&' '____')
  adb shell am force-stop com.android.chrome
  adb shell am start -a android.intent.action.VIEW -d "$BASE$p" com.android.chrome >/dev/null || true
  sleep 15
  adb exec-out screencap -p > "shots/$name-top.png" || true
  adb shell input swipe 540 1700 540 600 400 || true
  sleep 2
  adb exec-out screencap -p > "shots/$name-down.png" || true
done
ls -la shots
