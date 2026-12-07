# side-by-side crops: python3 cmp.py OUT kind... (before above after, two crops each)
import sys
from PIL import Image, ImageDraw, ImageFont
B='/home/claude/shots/pens/before/'; A='/home/claude/shots/pens/after/'
out=sys.argv[1]; ks=sys.argv[2:]; crop=(60,80,1300,620)  # handwriting
crop2=(20,1360-680,2400,1300) if False else (20,700,2400,1000)
rows=[]
for k in ks:
    for src in (B,A):
        im=Image.open(src+k+'.png').convert('RGB')
        a=im.crop(crop).resize((620,270)); b=im.crop(crop2).resize((1190,150))
        r=Image.new('RGB',(1840,270),'white'); r.paste(a,(0,0)); r.paste(b,(640,60)); rows.append(r)
s=Image.new('RGB',(1840,270*len(rows)),'white')
for i,r in enumerate(rows): s.paste(r,(0,270*i))
s.save(out)
