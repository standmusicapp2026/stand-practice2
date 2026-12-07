# close-ups at full size: python3 zoom.py OUT x0 y0 w h kind...  (before left, after right)
import sys
from PIL import Image
B='/home/claude/shots/pens/before/'; A='/home/claude/shots/pens/after/'
out=sys.argv[1]; x,y,w,h=map(int,sys.argv[2:6]); ks=sys.argv[6:]
s=Image.new('RGB',(w*2+20,(h+10)*len(ks)),'white')
for i,k in enumerate(ks):
    for j,src in enumerate((B,A)): s.paste(Image.open(src+k+'.png').convert('RGB').crop((x,y,x+w,y+h)),(j*(w+20),i*(h+10)))
s.save(out)
