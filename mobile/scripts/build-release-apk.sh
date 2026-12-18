#!/usr/bin/env bash
# Local release APK: Expo prebuild + Gradle assembleRelease. No EAS.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export JAVA_HOME="${JAVA_HOME:-$HOME/.local/jdk-17}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$ANDROID_HOME}"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"

if [[ ! -x "$JAVA_HOME/bin/java" ]]; then
  echo "JDK 17 not found at $JAVA_HOME"
  echo "Install it, or set JAVA_HOME to a JDK 17 folder."
  exit 1
fi

if [[ ! -d "$ANDROID_HOME/platforms/android-37.0" ]]; then
  echo "Android SDK platform 37 not found at $ANDROID_HOME"
  echo "Install the SDK, or set ANDROID_HOME."
  exit 1
fi

echo "Java:  $($JAVA_HOME/bin/java -version 2>&1 | head -1)"
echo "SDK:   $ANDROID_HOME"
echo "API:   ${EXPO_PUBLIC_API_URL:-"(from mobile/.env or app.json)"}"
echo

npx expo prebuild --platform android --clean

mkdir -p android
printf 'sdk.dir=%s\n' "$ANDROID_HOME" > android/local.properties

cd android
./gradlew :app:assembleRelease --no-daemon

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
