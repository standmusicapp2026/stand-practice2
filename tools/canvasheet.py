# Contact sheets of the new layouts for the user: the pages as drawn by the app, with their names.
from PIL import Image, ImageDraw, ImageFont
import sys
D = '/home/claude/shots/canva/'; OUT = '/home/claude/shots/'
try: F = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-SemiBold.otf', 26); FT = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf', 44)
except Exception: F = FT = ImageFont.load_default()
def sheet(name, title, items, cols=4, w=500):
    ims = [(Image.open(D + f).convert('RGB'), lab) for f, lab in items]
    ims = [(im.resize((w, int(im.height * w / im.width))), lab) for im, lab in ims]
    rows = (len(ims) + cols - 1) // cols; ch = max(im.height for im, _ in ims) + 60; gap = 36
    S = Image.new('RGB', (cols * w + (cols + 1) * gap, 110 + rows * (ch + gap)), (236, 233, 228)); g = ImageDraw.Draw(S)
    g.text((gap, 34), title, fill=(30, 34, 48), font=FT)
    for i, (im, lab) in enumerate(ims):
        x = gap + (i % cols) * (w + gap); y = 110 + (i // cols) * (ch + gap)
        S.paste(im, (x, y)); g.rectangle([x - 1, y - 1, x + im.width, y + im.height], outline=(200, 195, 188))
        g.text((x, y + im.height + 14), lab, fill=(50, 54, 66), font=F)
    S.save(OUT + name); print(OUT + name, S.size)
sheet('canva_sheet1_games.png', 'Games and cards', [('g-bingo.png', 'Practice bingo'), ('g-path.png', 'Practice path game'), ('g-dice.png', 'Roll and play'), ('g-memory.png', 'Note memory game'), ('g-character.png', 'Play it like…'), ('g-flash.png', 'Note flash cards'), ('g-rhythm.png', 'Rhythm cards'), ('th-detective.png', 'Note detectives (Music theory)')])
sheet('canva_sheet2_teaching.png', 'Teaching and children', [('k-jar.png', 'Practice jar'), ('k-feelings.png', 'How did practice feel?'), ('k-parts-cello.png', 'Parts of the cello'), ('k-parts-violin.png', 'Parts of the violin'), ('k-star.png', 'Student of the month'), ('k-parents.png', 'Lesson news for parents'), ('p-journal.png', 'Practice journal'), ('p-wish.png', 'Repertoire wish list')])
sheet('canva_sheet3_more.png', 'Vision board, camp, quartet, concert', [('p-vision.png', 'Music vision board'), ('e-camp.png', 'Orchestra camp'), ('e-quartet.png', 'Quartet rehearsal'), ('c-bold.png', 'Bold poster'), ('c-thanks.png', 'Thank-you card, with photo')], cols=5, w=420)
sheet('canva_sheet4_themes_devices.png', 'In other colours and on the devices', [('g-character_night.png', 'Night: Play it like…'), ('k-feelings_night.png', 'Night: feelings diary'), ('g-bingo_ocean.png', 'Ocean: bingo'), ('dev_phone_k-parts-cello.png', 'iPhone: parts of the cello'), ('dev_ipadport_g-dice.png', 'iPad upright: roll and play'), ('dev_phone_gallery_games.png', 'iPhone: the gallery')], cols=6, w=380)
