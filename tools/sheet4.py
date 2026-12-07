import sys
from PIL import Image
# sheet4.py out.png a.png b.png ... : side by side, each 500 wide
fs = sys.argv[2:]; ims = [Image.open(f).convert('RGB') for f in fs]
W = 560; ims = [im.resize((W, int(im.height * W / im.width))) for im in ims]
H = max(i.height for i in ims); out = Image.new('RGB', (W * len(ims) + 10 * (len(ims) - 1), H), (90, 90, 90))
for i, im in enumerate(ims): out.paste(im, (i * (W + 10), 0))
out.save(sys.argv[1])
