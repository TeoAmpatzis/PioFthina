#!/usr/bin/env bash
# Runs inside android-emulator-runner (android-sim.yml): opens each page in the emulator's real Chrome and saves four
# screenshots per page (top, then after 1, 2 and 3 swipes of one screen each) into shots/. Never fails the run.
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
  for n in 1 2 3; do
    adb shell input swipe 540 1900 540 500 400 || true  # Pixel 7 is 1080x2400: one swipe = 1400 px, x = centre
    sleep 2
    adb exec-out screencap -p > "shots/$name-down$n.png" || true
  done
done
ls -la shots
