from PIL import Image, ImageDraw, ImageFont
B='/home/claude/shots/pens/before/'; A='/home/claude/shots/pens/after/'; O='/home/claude/shots/pens/final2/'
import os; os.makedirs(O, exist_ok=True)
F=lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', s)
R=lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', s)
sc=[('pencil','Lápis: sombrear com o Pencil deitado','Bola sombreada com o lápis deitado, tracejado com ele de pé, e duas ondas: de pé (fina) e deitado (larga e suave).',(250,450,1450,1100)),
    ('charcoal','Carvão e o dedo para esfumar','À direita de cada desenho, o dedo passou por cima e esfumou. Antes não havia dedo.',(1050,380,2250,1030)),
    ('pastel','Pastel seco e o dedo para esfumar','Três cores lado a lado; o dedo passou na horizontal pelo meio e misturou-as.',(250,300,1450,950)),
    ('water','Aguarela: camadas por cima umas das outras','Azul, amarelo e vermelho por cima uns dos outros: onde se cruzam a cor soma-se, como em papel.',(200,500,1400,1150)),
    ('paint','Guache: cores que se misturam','Amarelo pintado por cima do vermelho apanha um pouco dele (fica laranja); o branco por cima do azul fica azul-claro.',(200,500,1400,1150))]
for n,(k,t,sub,crop) in enumerate(sc,13):
    s=Image.new('RGB',(1200,130+40+650+40+650+40+650),'white'); d=ImageDraw.Draw(s)
    d.text((30,22),f'{n}. {t}',fill='#111',font=F(38)); import textwrap
    for li,ln in enumerate(textwrap.wrap(sub,95)): d.text((30,70+li*26),ln,fill='#444',font=R(21)); y=130
    for lab,src in (('Antes',B),('Depois',A)):
        d.text((30,y+5),lab,fill='#c62828' if lab=='Antes' else '#2e7d32',font=F(28)); y+=40
        s.paste(Image.open(src+f'sc_{k}.png').convert('RGB').resize((1200,650)),(0,y)); y+=650
    d.text((30,y+5),'Depois, de perto',fill='#555',font=F(26)); y+=40
    s.paste(Image.open(A+f'sc_{k}.png').convert('RGB').crop(crop),(0,y))
    s.save(O+f'{n:02d}_{k}.png')
print('ok')
