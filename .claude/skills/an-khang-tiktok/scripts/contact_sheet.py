"""Extract frames at given seconds from a video and tile them into one PNG for review.
usage: python3 contact_sheet.py video.mp4 out.png 1 6 12 20 ..."""
import subprocess, sys, tempfile, os
from PIL import Image
v, out, ts = sys.argv[1], sys.argv[2], sys.argv[3:]
tmp = tempfile.mkdtemp(); ims = []
for t in ts:
    p = os.path.join(tmp, f'{t}.png')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', t, '-i', v, '-frames:v', '1', '-vf', 'scale=270:-1', p], check=True)
    ims.append(Image.open(p))
w, h = ims[0].size
s = Image.new('RGB', (w * len(ims), h)); [s.paste(im, (i * w, 0)) for i, im in enumerate(ims)]; s.save(out); print(out)
