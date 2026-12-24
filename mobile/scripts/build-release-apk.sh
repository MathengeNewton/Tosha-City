#!/usr/bin/env bash
# Local release APK: Expo + Gradle. No EAS.
# Default: incremental (reuse android/, Gradle cache, daemon).
# Full regen: CLEAN=1 npm run build:apk:release   OR   npm run build:apk:release:clean
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

CLEAN="${CLEAN:-0}"
for arg in "$@"; do
  case "$arg" in
    --clean) CLEAN=1 ;;
  esac
done

export JAVA_HOME="${JAVA_HOME:-$HOME/.local/jdk-17}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$ANDROID_HOME}"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"

# Always use the home disk. Cursor may inject GRADLE_USER_HOME under
# /tmp/cursor-sandbox-cache, and /tmp is a small tmpfs that fills up.
export TMPDIR="$HOME/tmp"
export TEMP="$TMPDIR"
export TMP="$TMPDIR"
export GRADLE_USER_HOME="$HOME/.gradle"
mkdir -p "$TMPDIR" "$GRADLE_USER_HOME"

if [[ ! -x "$JAVA_HOME/bin/java" ]]; then
  echo "JDK 17 not found at $JAVA_HOME"
  echo "Install it, or set JAVA_HOME to a JDK 17 folder."
  exit 1
fi

if [[ ! -d "$ANDROID_HOME/platforms/android-37.0" && ! -d "$ANDROID_HOME/platforms/android-37" ]]; then
  echo "Android SDK platform 37 not found at $ANDROID_HOME"
  echo "Install the SDK, or set ANDROID_HOME."
  exit 1
fi

# Keep machine-wide Gradle caps in place (created once; not wiped by prebuild).
GRADLE_PROPS="$GRADLE_USER_HOME/gradle.properties"
if [[ ! -f "$GRADLE_PROPS" ]]; then
  cat > "$GRADLE_PROPS" <<'EOF'
org.gradle.jvmargs=-Xmx1536m -XX:MaxMetaspaceSize=384m -Dfile.encoding=UTF-8
kotlin.daemon.jvmargs=-Xmx768m
org.gradle.workers.max=2
org.gradle.parallel=true
org.gradle.caching=true
org.gradle.daemon=true
org.gradle.vfs.watch=false
EOF
fi

echo "Java:  $($JAVA_HOME/bin/java -version 2>&1 | head -1)"
echo "SDK:   $ANDROID_HOME"
echo "API:   ${EXPO_PUBLIC_API_URL:-"(from mobile/.env or app.json)"}"
echo "Mode:  $([[ "$CLEAN" == "1" ]] && echo 'clean rebuild' || echo 'incremental (cached)')"
echo

if [[ "$CLEAN" == "1" || ! -d android || ! -f android/gradlew ]]; then
  echo ">> Generating native android/ project..."
  npx expo prebuild --platform android --clean
else
  echo ">> Reusing existing android/ (skipping prebuild --clean)"
  echo "   Pass --clean or CLEAN=1 after changing native deps / app.json plugins."
fi

mkdir -p android
printf 'sdk.dir=%s\n' "$ANDROID_HOME" > android/local.properties

# Lighten project Gradle settings without fighting Expo CNG forever.
# Prebuild can rewrite this file; we re-apply after each generate.
# Never append onto an existing line — that corrupted
# expo.inlineModules.watchedDirectories=[] and broke generateInlineModules.
PROP_FILE=android/gradle.properties
if [[ -f "$PROP_FILE" ]]; then
  python3 - <<'PY'
from pathlib import Path
path = Path("android/gradle.properties")
text = path.read_text()
# Repair accidental glue from older script runs
text = text.replace(
    "expo.inlineModules.watchedDirectories=[]reactNativeArchitectures=",
    "expo.inlineModules.watchedDirectories=[]\nreactNativeArchitectures=",
)
lines = text.splitlines()
wanted = {
    "reactNativeArchitectures": "arm64-v8a",
    "org.gradle.jvmargs": "-Xmx1536m -XX:MaxMetaspaceSize=384m -Dfile.encoding=UTF-8",
    "org.gradle.workers.max": "2",
    "org.gradle.caching": "true",
    "expo.inlineModules.watchedDirectories": "[]",
}
seen = set()
out = []
for line in lines:
    if not line or line.lstrip().startswith("#") or "=" not in line:
        out.append(line)
        continue
    key, _, _ = line.partition("=")
    key = key.strip()
    if key in wanted:
        out.append(f"{key}={wanted[key]}")
        seen.add(key)
    else:
        out.append(line)
for key, value in wanted.items():
    if key not in seen:
        out.append(f"{key}={value}")
path.write_text("\n".join(out) + "\n")
print("patched", path)
PY
fi

cd android

# Daemon + cache + 2 workers. arm64 only. No --no-daemon (that wastes RAM restarting).
./gradlew :app:assembleRelease \
  --max-workers=2 \
  -PreactNativeArchitectures=arm64-v8a \
  -Djava.io.tmpdir="$TMPDIR" \
  -Dorg.gradle.caching=true

APK_SRC="$ROOT/android/app/build/outputs/apk/release/app-release.apk"
if [[ ! -f "$APK_SRC" ]]; then
  echo "Release APK was not produced at $APK_SRC"
  exit 1
fi

mkdir -p "$ROOT/dist"
APK_OUT="$ROOT/dist/toshacity-release.apk"
cp "$APK_SRC" "$APK_OUT"

echo
echo "Release APK:"
ls -lh "$APK_OUT"
python3 - <<PY
import os
path = r"$APK_OUT"
size = os.path.getsize(path)
print(f"Size: {size / (1024 * 1024):.2f} MB")
print(path)
PY
