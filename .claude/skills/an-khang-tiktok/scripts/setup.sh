#!/bin/sh
# Cài toàn bộ bộ công cụ trong một lệnh. usage: sh setup.sh <thư mục làm việc> [hotline]
# Tạo: <dir>/engine (C++ đã build), <dir>/remotion (đã npm install + sfx), <dir>/cpp-3d-styles (thư viện 630 kiểu, MIT).
set -eu
SK="$(cd "$(dirname "$0")/.." && pwd)"; W="${1:-$PWD/ankhang-work}"; HOT="${2:-0888 212 488}"
mkdir -p "$W"
[ -d "$W/engine" ] || cp -r "$SK/engine" "$W/engine"
[ -d "$W/remotion" ] || cp -r "$SK/remotion" "$W/remotion"
cp -r "$SK/scripts" "$W/scripts"
pip install -q --break-system-packages pillow fonttools brotli 2>/dev/null || pip install -q pillow fonttools brotli
(cd "$W/remotion" && npm install --no-audit --no-fund --silent && node scripts/sfx.js >/dev/null)
(cd "$W/engine" && python3 make_textures.py "$HOT" && sh build.sh)
[ -d "$W/cpp-3d-styles" ] || git clone -q --depth 1 https://github.com/petergpt/cpp-3d-styles.git "$W/cpp-3d-styles" || echo "(không tải được cpp-3d-styles — chỉ cần khi muốn kiểu 3D mới)"
HS=$(ls -d /opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell 2>/dev/null | head -1 || true)
echo "XONG. Thư mục làm việc: $W"
echo "Chromium cho Remotion: ${HS:-<không thấy, Remotion sẽ tự tải>}"
