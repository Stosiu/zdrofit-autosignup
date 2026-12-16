#!/usr/bin/env bash
set -euo pipefail

binary=$1
version=${2#v}
out=$3
root=$(cd "$(dirname "$0")/.." && pwd)
app="$out/Zdrofit.app"

rm -rf "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp "$binary" "$app/Contents/MacOS/zdrofit"
cp "$root/apps/desktop/assets/macos/AppIcon.icns" "$app/Contents/Resources/AppIcon.icns"
sed "s/__VERSION__/$version/g" "$root/scripts/Info.plist" > "$app/Contents/Info.plist"
codesign --force --deep --sign - "$app"
echo "$app"
