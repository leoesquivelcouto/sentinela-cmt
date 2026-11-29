import pymupdf as f, json, os, sys, glob, re
from PIL import Image, ImageDraw
L = lambda x: chr(92) * 2 + '?' + chr(92) + os.path.abspath(x)
SP = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(SP, 'figs'); os.makedirs(OUT, exist_ok=True)
seg = json.load(open(os.path.join(SP, 'seg', 'segfigs.json'), encoding='utf-8'))
pdfs = {}
for p in glob.glob('02_PROVAS/*/Prova_6ano_PS*.pdf'):
    if 'caderno' in p: continue
    pdfs['PS' + re.search(r'PS(\d{4})', p).group(1)] = p
index = []
for tag, L_ in seg.items():
    d = f.open(L(pdfs[tag]))
    for s in L_:
        for k, fg in enumerate(s['figs']):
            fn = f"{s['id']}_f{k+1}.png"
            pix = d[fg['page']].get_pixmap(dpi=150, clip=f.Rect(fg['rect']))
            pix.save(os.path.join(OUT, fn))
            index.append((fn, s['disc'], fg['raster'], pix.width, pix.height))
json.dump(index, open(os.path.join(SP, 'figs_index.json'), 'w'), indent=0)
# contact sheets
CW, CH, COLS = 330, 250, 4
mi = [x for x in index if x[1] == 'MA']
sheets = [mi[i:i + 16] for i in range(0, len(mi), 16)]
for si, sh in enumerate(sheets):
    rows = (len(sh) + COLS - 1) // COLS
    im = Image.new('RGB', (CW * COLS, (CH + 18) * rows), 'white')
    dr = ImageDraw.Draw(im)
    for i, (fn, disc, ras, w, h) in enumerate(sh):
        x, y = (i % COLS) * CW, (i // COLS) * (CH + 18)
        t = Image.open(os.path.join(OUT, fn)); t.thumbnail((CW - 8, CH - 4))
        im.paste(t, (x + 4, y + 16))
        dr.rectangle([x + 2, y + 14, x + CW - 2, y + CH + 16], outline='red')
        dr.text((x + 4, y + 2), f"{fn[:-4]} {'R' if ras else ''} {w}x{h}", fill='blue')
    im.save(os.path.join(SP, f'sheet_{si:02d}.png'))
print(len(index), 'figs', len(sheets), 'sheets')
