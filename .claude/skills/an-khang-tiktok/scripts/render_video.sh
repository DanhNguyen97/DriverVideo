#!/bin/sh
# Render trọn một video: nền 3D C++ → Remotion (chữ + âm thanh) → kiểm tra.
# usage: sh render_video.sh <thư mục làm việc> <renderer C++> <số khung> <plate tên.mp4> <Composition Id> "<Tên file ra>"
#   vd: sh render_video.sh ~/ankhang-work render_bhayc1 1470 plate2.mp4 BHayC1 "Hoc B hay C1 - An Khang 3D"
# Chạy LẦN LƯỢT (máy 2 nhân / 8 GB không chịu nổi chạy song song việc khác).
set -eu
W=$1; BIN=$2; N=$3; PLATE=$4; ID=$5; NAME=$6
cd "$W/engine" && sh render_plate.sh "$BIN" "$N" "$W/remotion/public/plate/$PLATE"
HS=$(ls -d /opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell 2>/dev/null | head -1 || true)
cd "$W/remotion"
npx remotion render src/index.ts "$ID" "out/$NAME.mp4" ${HS:+--browser-executable=$HS} --codec=h264 --crf=19 --concurrency=2 --log=error
O="out/$NAME.mp4"
echo "độ dài: $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$O") s"
ffmpeg -i "$O" -af volumedetect -vn -f null - 2>&1 | grep -E "mean_volume|max_volume" || true
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$O")
python3 "$W/scripts/contact_sheet.py" "$O" "out/$NAME - kiem tra.png" $(python3 -c "d=$D;print(' '.join(f'{d*(i+.5)/8:.1f}' for i in range(8)))")
