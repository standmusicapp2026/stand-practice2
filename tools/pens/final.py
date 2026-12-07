from PIL import Image, ImageDraw, ImageFont
B='/home/claude/shots/pens/before/'; A='/home/claude/shots/pens/after/'; O='/home/claude/shots/pens/final/'
import os; os.makedirs(O, exist_ok=True)
names={'fountain':'Caneta de tinta permanente','ball':'Esferográfica','calli':'Caligrafia','pencil':'Lápis','charcoal':'Carvão','crayon':'Lápis de cera','pastel':'Pastel seco','marker':'Marcador','felt':'Caneta de feltro','brush':'Pincel de tinta-da-china','paint':'Guache','water':'Aguarela'}
F=lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', s)
for n,(k,t) in enumerate(names.items(),1):
    s=Image.new('RGB',(1200,90+40+650+40+650+40+230),'white'); d=ImageDraw.Draw(s)
    d.text((30,25),f'{n}. {t}',fill='#111',font=F(40)); y=90
    for lab,src in (('Antes',B),('Depois',A)):
        d.text((30,y+5),lab,fill='#c62828' if lab=='Antes' else '#2e7d32',font=F(28)); y+=40
        s.paste(Image.open(src+k+'.png').convert('RGB').resize((1200,650)),(0,y)); y+=650
    d.text((30,y+5),'De perto: antes | depois',fill='#555',font=F(26)); y+=40
    for j,src in enumerate((B,A)): s.paste(Image.open(src+k+'.png').convert('RGB').crop((80,110,670,330)).resize((590,220)),(j*610,y))
    s.save(O+f'{n:02d}_{k}.png')
print('ok')
