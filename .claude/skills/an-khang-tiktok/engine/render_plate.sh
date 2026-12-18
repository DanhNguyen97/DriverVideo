#!/bin/sh
# usage: sh render_plate.sh <renderer> <total frames> <out.mp4>
# Renders 1080x1920@30 in two halves in parallel (2 CPU cores), then joins them.
# Run from the engine folder (needs assets/*.pgm|ppm next to the binary: copied by make_textures.py).
set -eu
cd "$(dirname "$0")"
BIN=./$1; N=$2; OUT=$3; H=$((N/2)); ENC="-c:v libx264 -preset medium -crf 16 -pix_fmt yuv420p -threads 1"
($BIN 1080 1920 0 $H | ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 1080x1920 -framerate 30 -i - $ENC part_a.mp4) &
($BIN 1080 1920 $H $((N-H)) | ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 1080x1920 -framerate 30 -i - $ENC part_b.mp4) &
wait
printf "file 'part_a.mp4'\nfile 'part_b.mp4'\n" > parts.txt
ffmpeg -v error -y -f concat -i parts.txt -c copy "$OUT"
rm -f part_a.mp4 part_b.mp4 parts.txt
ffprobe -v error -count_packets -show_entries stream=nb_read_packets -of csv=p=0 "$OUT"
