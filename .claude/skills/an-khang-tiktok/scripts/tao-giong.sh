#!/bin/bash
# Tạo giọng HoaiMy (Microsoft edge-tts) cho từng dòng của lines.txt → 1.mp3, 2.mp3, ...
# CHẠY TRÊN TERMINAL MÁY MAC CỦA NGƯỜI DÙNG (máy cloud và khu làm việc của Claude bị chặn dịch vụ giọng Microsoft).
# Chạy lại được: câu nào đã có file thì bỏ qua; mỗi câu lỗi thử lại 4 lần.
cd "$(dirname "$0")"
VOICE="${VOICE:-vi-VN-HoaiMyNeural}"; RATE="${RATE:-+12%}"
python3 -m pip install --user -q edge-tts 2>/dev/null
i=1; loi=0
while IFS= read -r line; do
  [ -z "$line" ] && continue
  if [ -s "$i.mp3" ]; then echo "đã có $i.mp3"; i=$((i+1)); continue; fi
  ok=0
  for lan in 1 2 3 4; do
    if python3 -m edge_tts --voice "$VOICE" --rate="$RATE" --text "$line" --write-media "$i.mp3" 2>loi.txt && [ -s "$i.mp3" ]; then ok=1; break; fi
    echo "câu $i lỗi, thử lại lần $((lan+1))..."; sleep 8
  done
  sleep 2
  if [ $ok = 1 ]; then echo "xong $i.mp3"; else echo "CÂU $i VẪN LỖI:"; tail -3 loi.txt; loi=1; rm -f "$i.mp3"; fi
  i=$((i+1))
done < lines.txt
[ $loi = 0 ] && echo "HOÀN TẤT: đủ các file" || echo "Còn câu lỗi — chạy lại lệnh này, hoặc gửi dòng lỗi cho Claude"
