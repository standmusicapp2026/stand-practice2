#!/bin/bash
# Runs on an Android emulator in the build workflow: installs the test build, lets Stand walk
# through itself (probe.js), takes a picture at each step and says what went well.
set -u
NAME="$1"; ROT="$2"            # ROT: 0 upright, 1 sideways
# (every adb call has a time limit, and each stage says so in the log: a stuck emulator shows where)
ADB="$(command -v adb)"
adb() { timeout 120 "$ADB" "$@"; }
say() { echo "[probe $(date +%H:%M:%S)] $*"; }
OUT="shots/$NAME"; mkdir -p "$OUT"
say waiting; adb wait-for-device
say installing; adb install -r android/app/build/outputs/apk/debug/app-debug.apk >/dev/null; say "installed ($?)"
adb shell pm grant com.paulo.stand android.permission.RECORD_AUDIO || true
adb shell pm grant com.paulo.stand android.permission.CAMERA || true
adb shell settings put system accelerometer_rotation 0
adb shell settings put system user_rotation "$ROT"
adb shell cmd window user-rotation lock "$ROT" 2>/dev/null || true
adb shell wm size >> "$OUT/device.txt"; adb shell wm density >> "$OUT/device.txt"
adb shell dumpsys webviewupdate | grep -i "current webview package" >> "$OUT/device.txt" || true
adb logcat -c
# (a stand-in device on this computer for Play together and Send nearby over the Wi-Fi)
( cd "$OUT" && exec python3 ../../android/ci/lanpeer.py 47123 >/dev/null 2>&1 < /dev/null ) &
LANPEER=$!; sleep 1
say starting Stand
adb shell am start -n com.paulo.stand/app.stand.android.MainActivity --ez probe true >/dev/null
seen=""
for i in $(seq 1 540); do
  sleep 1
  # (never longer than 10 minutes, whatever the emulator does; a note every half minute)
  [ $SECONDS -gt 900 ] && { say "stopped: the emulator stopped answering"; break; }
  [ $((i % 30)) -eq 0 ] && say "${i}s, pictures:${seen:- none}"
  adb logcat -d -s chromium:* Stand:* > "$OUT/log.txt" 2>/dev/null
  for s in $(grep -o "STANDSHOT [a-z]*" "$OUT/log.txt" | awk '{print $2}'); do
    case " $seen " in *" $s "*) ;; *) adb exec-out screencap -p > "$OUT/$s.png"; seen="$seen $s"
      # (the share sheet is closed with Back; at the library one Back must not leave Stand)
      if [ "$s" = share ] || [ "$s" = backidle ]; then sleep 1; adb shell input keyevent KEYCODE_BACK; sleep 2; adb exec-out screencap -p > "$OUT/$s-after.png"; fi;; esac
  done
  grep -q '"step":"done"\|probe failed' "$OUT/log.txt" && break
done
say "walk ended after ${i}s"
adb exec-out screencap -p > "$OUT/end.png"
adb shell ls -R /sdcard/Documents/Stand > "$OUT/standfolder.txt" 2>&1 || true
echo "-- Documents/Stand:"; head -30 "$OUT/standfolder.txt"
grep -o 'STANDPROBE {.*}' "$OUT/log.txt" | sed 's/STANDPROBE //' > "$OUT/steps.txt"
kill "$LANPEER" 2>/dev/null || true
echo "-- the stand-in device on the Wi-Fi:"; tail -25 "$OUT/lanpeer.log" 2>/dev/null || true
echo "== $NAME"; cat "$OUT/device.txt"; cat "$OUT/steps.txt"
grep -q '"step":"done"' "$OUT/steps.txt" || { echo "the walk did not finish"; exit 1; }
! grep -q '"ok":false' "$OUT/steps.txt"
