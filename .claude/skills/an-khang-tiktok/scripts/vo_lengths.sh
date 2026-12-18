#!/bin/sh
# In độ dài (khung @30fps) của từng file giọng 1.mp3..N.mp3 trong thư mục $1 — dùng để chia độ dài cảnh.
for f in $(ls "$1"/*.mp3 | sort -V); do d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f"); echo "$(basename $f) $d s  $(python3 -c "import math;print(math.ceil($d*30))") khung"; done
