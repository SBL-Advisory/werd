"""
Takes the preview pictures Android 11 and earlier show in the widget list,
by cropping the previews an Android 12+ launcher draws from the preview
layouts. Needs Pillow, adb on the PATH (or ANDROID_HOME set) and one device or
emulator with the app installed and its widget list open on Werd's section,
in the language wanted. For English:

    python capture_previews.py drawable-nodpi "Next prayer=werd_widget_small" \
      "Prayer times=werd_widget_wide" "Prayer times, one row=werd_widget_row" \
      "Prayer times, full day=werd_widget_large" \
      "Azkar now=werd_azkar_small" "Daily azkar=werd_azkar_wide"

and for Arabic `drawable-ar-nodpi` with the Arabic labels. Each argument maps
a widget's label in the list to its file name; the pictures are written to
res/<folder>/<name>_preview_image.webp.
"""
import subprocess, sys, time, os, io, shutil, xml.etree.ElementTree as ET, re
from PIL import Image, ImageDraw, ImageChops
SDK = os.environ.get('ANDROID_HOME') or os.environ.get('ANDROID_SDK_ROOT')
ADB = shutil.which('adb') or (os.path.join(SDK, 'platform-tools', 'adb') if SDK else 'adb')
RES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'android', 'src', 'main', 'res')
OUT = os.path.join(RES, sys.argv[1])
# The widgets' corner radius (24dp) as the launcher draws the previews.
CORNER = 63
NAMES = dict(arg.split('=', 1) for arg in sys.argv[2:])  # label -> file name
os.makedirs(OUT, exist_ok=True)
def adb(*a):
    return subprocess.run([ADB, *a], capture_output=True, env={**os.environ, 'MSYS_NO_PATHCONV': '1'}).stdout
def nodes():
    adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml')
    root = ET.fromstring(adb('shell', 'cat', '/sdcard/ui.xml').decode('utf-8'))
    out = []
    for n in root.iter('node'):
        rid = n.get('resource-id') or ''
        b = list(map(int, re.findall(r'\d+', n.get('bounds'))))
        if rid.endswith('widget_preview'): out.append(('p', b, n))
        if rid.endswith('widget_details'):
            texts = [c.get('text') for c in n.iter('node') if c.get('text')]
            out.append(('d', b, texts[0] if texts else ''))
    return out
done = set()
for step in range(12):
    ns = nodes()
    shot = Image.open(io.BytesIO(adb('exec-out', 'screencap', '-p'))).convert('RGB')
    height = shot.size[1]
    for i, (kind, b, n) in enumerate(ns):
        # Only previews fully on screen, clear of the search bar and the tabs below.
        if kind != 'p' or b[3] - b[1] < height // 40 or b[1] < height * 0.23 or b[3] > height * 0.9: continue
        label = next((x[2] for x in ns[i + 1:] if x[0] == 'd'), '')
        if label not in NAMES or label in done: continue
        crop = shot.crop(tuple(b))
        bg = Image.new('RGB', crop.size, crop.getpixel((2, 2)))
        box = ImageChops.difference(crop, bg).convert('L').point(lambda v: 255 if v > 12 else 0).getbbox()
        crop = crop.crop(box)
        # Inset by 2 pixels, so no list background shows at the corners.
        w, h = crop.size
        mask = Image.new('L', crop.size, 0)
        ImageDraw.Draw(mask).rounded_rectangle([2, 2, w - 3, h - 3], radius=CORNER, fill=255)
        crop.putalpha(mask)
        crop.save(f'{OUT}/{NAMES[label]}_preview_image.webp', quality=88, method=6)
        done.add(label); print('saved', NAMES[label], crop.size)
    if len(done) == len(NAMES): break
    x = str(shot.size[0] // 2)
    adb('shell', 'input', 'swipe', x, str(int(height * 0.75)), x, str(int(height * 0.46)), '500')
    time.sleep(1.2)
print('missing', set(NAMES) - done)
