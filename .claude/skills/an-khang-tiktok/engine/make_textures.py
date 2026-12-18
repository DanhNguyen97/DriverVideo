"""Regenerate the textures the C++ renderers load (run from the engine folder):
sign.pgm (roof sign "TẬP LÁI"), billboard.ppm (school roof sign), truck.ppm (C1 truck side).
Needs Pillow + fontTools[woff] (brotli). Edit the strings here to change school name / hotline."""
import os, sys
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
REM = os.path.join(HERE, '..', 'remotion', 'public')
LOGO = os.path.join(REM, 'logo-ankhang.png')
HOTLINE = sys.argv[1] if len(sys.argv) > 1 else '0888 212 488'
ttf = os.path.join(HERE, 'assets', 'bvp900.ttf')
if not os.path.exists(ttf):
    f = TTFont(os.path.join(REM, 'fonts', 'BeVietnamPro-900.woff2')); f.flavor = None; f.save(ttf)
def font(n): return ImageFont.truetype(ttf, n)
# roof sign
im = Image.new('L', (480, 168), 0); d = ImageDraw.Draw(im)
d.rectangle([8, 8, 471, 159], outline=255, width=10)
b = d.textbbox((0, 0), 'TẬP LÁI', font=font(104))
d.text(((480 - (b[2] - b[0])) / 2 - b[0], (168 - (b[3] - b[1])) / 2 - b[1] + 4), 'TẬP LÁI', font=font(104), fill=255)
im.save(os.path.join(HERE, 'sign.pgm'))
logo = Image.open(LOGO).convert('RGBA')
# billboard
im = Image.new('RGB', (1200, 300), (27, 122, 58)); d = ImageDraw.Draw(im)
d.rectangle([0, 0, 1199, 299], outline=(255, 255, 255), width=14)
lg = logo.resize((240, 240), Image.LANCZOS); im.paste(lg, (30, 30), lg)
d.text((300, 48), 'TRƯỜNG LÁI', font=font(78), fill=(255, 255, 255))
d.text((300, 140), 'AN KHANG', font=font(78), fill=(255, 216, 77))
d.text((780, 170), HOTLINE, font=font(44), fill=(255, 255, 255))
im.save(os.path.join(HERE, 'billboard.ppm'))
# truck side
t = Image.new('RGB', (800, 300), (27, 122, 58)); d = ImageDraw.Draw(t)
lg = logo.resize((200, 200), Image.LANCZOS); t.paste(lg, (30, 50), lg)
d.text((250, 70), 'AN KHANG', font=font(78), fill=(255, 255, 255))
d.text((255, 170), 'TẬP LÁI C1', font=font(44), fill=(255, 216, 77))
t.save(os.path.join(HERE, 'truck.ppm'))
print('textures ok')
