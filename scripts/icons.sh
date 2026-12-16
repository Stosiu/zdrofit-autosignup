#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../apps/desktop/assets"
for tool in resvg magick iconutil; do
  command -v "$tool" >/dev/null || { echo "missing $tool (cargo install resvg, brew install imagemagick; iconutil ships with macOS)" >&2; exit 1; }
done

sed 's/viewBox="0 0 1024 1024"/viewBox="100 100 824 824"/' icon/icon.svg > icon/logo.svg

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

iconset="$tmp/AppIcon.iconset"
mkdir "$iconset"
for size in 16 32 128 256 512; do
  resvg -w "$size" -h "$size" icon/icon.svg "$iconset/icon_${size}x${size}.png"
  resvg -w $((size * 2)) -h $((size * 2)) icon/icon.svg "$iconset/icon_${size}x${size}@2x.png"
done
iconutil -c icns "$iconset" -o macos/AppIcon.icns

for size in 16 24 32 48 64 128 256; do
  resvg -w "$size" -h "$size" icon/logo.svg "$tmp/logo-$size.png"
done
magick "$tmp"/logo-{16,24,32,48,64,128,256}.png windows/zdrofit.ico
magick "$tmp/logo-128.png" -depth 8 rgba:icon-128.rgba
