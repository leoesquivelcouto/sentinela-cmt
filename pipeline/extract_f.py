"""Segmenta cada prova em textos-base, questões e propostas de redação; extrai texto e recortes (PNG)."""
import pymupdf as f, re, sys, os, glob, json
sys.stdout.reconfigure(encoding='utf-8')
L = lambda x: chr(92) * 2 + '?' + chr(92) + os.path.abspath(x)
OUT = sys.argv[1]  # pasta de saída (scratchpad)
os.makedirs(OUT, exist_ok=True)

HDR = re.compile(r'^\W*(?:QUEST[ÃA]O|Quest[ãa]o)\s*0?(\d{1,2})\b')
MAT = re.compile(r'^\W*(Prova de |PROVA DE )?(MATEM[ÁA]TICA|Matem[áa]tica)\s*$')
LPH = re.compile(r'^\W*(Prova de |PROVA DE )?(L[ÍI]NGUA PORTUGUESA|L[íi]ngua Portuguesa)\s*$')
STOP = re.compile(r'(FOLHA DE RESPOSTA|Folha de Resposta)')
RED = re.compile(r'^\W*(PRODU[ÇC][ÃA]O TEXTUAL|Produ[çc][ãa]o Textual)\s*$')
RASC = re.compile(r'^\W*(RASCUNHO|Rascunho:?)\s*$')
FOOT = re.compile(r'(CANDIDATO\s*:|P[áa]gina\s*\d+|Processo Seletivo( de Admiss[ãa]o)? ?\d{4}|^\s*\d{2}\s*/\s*\d{2}\s*/\s*\d{4}\s*$|Exame Intelectual – (L[íi]ngua|Matem)|^\s*6º Ano do Ensino Fundamental\s*$|^\s*Col[ée]gio Militar Tiradentes\s*$|^\s*–\s*\d+\s*–\s*$|^_{8,}|PROVAS DE MATEMÁTICA E LÍNGUA PORTUGUESA DO CONCURSO|^\s*ANO LETIVO|^\s*\d+\s*$)')
FIRSTMA = {'PS2015','PS2016','PS2017','PS2018'}
ALT = re.compile(r'^\s*(?:E\s*\(|e\)\s*\(|E\)\s*\(?|\(\s*E\s*\)|\d{2}\s*-\s*E\b|\d{2}-E\b|E\s*-\s)')

def items_of(page):
    W, H = page.rect.width, page.rect.height
    mid = W / 2
    out = []
    d = page.get_text('dict')
    for b in d['blocks']:
        x0, y0, x1, y1 = b['bbox']
        if b['type'] == 1:
            if (x1 - x0) * (y1 - y0) < 400: continue
            out.append({'kind': 'img', 'bbox': [x0, y0, x1, y1], 'text': ''})
            continue
        for ln in b.get('lines', []):
            t = ''.join(s['text'] for s in ln['spans'])
            if not t.strip(): continue
            lx0, ly0, lx1, ly1 = ln['bbox']
            if ly1 < 0.045 * H or ly0 > 0.955 * H: continue
            if FOOT.search(t) and not HDR.match(t): continue
            out.append({'kind': 'txt', 'bbox': [lx0, ly0, lx1, ly1], 'text': t})
    # vector drawings (figuras) -> registra área para recorte
    for dr in page.get_drawings():
        r = dr['rect']
        if r.width > 25 and r.height > 25 and r.width < W * 0.95:
            out.append({'kind': 'draw', 'bbox': [r.x0, r.y0, r.x1, r.y1], 'text': ''})
    # coluna
    for it in out:
        x0, _, x1, _ = it['bbox']
        it['col'] = 'L' if x1 <= mid + 12 else ('R' if x0 >= mid - 12 else 'F')
    fulls = sorted([i for i in out if i['col'] == 'F'], key=lambda i: i['bbox'][1])
    cols = [i for i in out if i['col'] != 'F']
    # bandas entre itens de largura total
    order = []
    cuts = [-1] + [i['bbox'][1] for i in fulls] + [1e9]
    fi = 0
    for k in range(len(cuts) - 1):
        lo, hi = cuts[k], cuts[k + 1]
        if k > 0:
            order.append(fulls[k - 1])
        band = [i for i in cols if lo <= (i['bbox'][1] + i['bbox'][3]) / 2 < hi]
        order += sorted([i for i in band if i['col'] == 'L'], key=lambda i: i['bbox'][1])
        order += sorted([i for i in band if i['col'] == 'R'], key=lambda i: i['bbox'][1])
    return order

def segment(path, tag):
    d = f.open(L(path))
    PCACHE = {}
    flow = []
    for pi, pg in enumerate(d):
        if pi == 0: continue  # capa/instruções
        for it in items_of(pg):
            it['page'] = pi
            flow.append(it)
    segs, cur = [], None
    disc = 'LP'
    seen_lp = set()
    pending = []  # itens antes de um cabeçalho (texto-base)
    stopped = False
    for it in flow:
        t = it['text']
        if it['kind'] == 'txt' and STOP.search(t): stopped = True
        if stopped: break
        if it['kind'] == 'txt' and RASC.match(t):
            continue
        if it['kind'] == 'txt' and MAT.match(t):
            if cur: segs.append(cur); cur = None
            if pending: segs.append({'type': 'texto', 'disc': disc, 'items': pending}); pending = []
            disc = 'MA'; continue
        if it['kind'] == 'txt' and LPH.match(t):
            if cur: segs.append(cur); cur = None
            if pending: segs.append({'type': 'texto', 'disc': disc, 'items': pending}); pending = []
            disc = 'LP'; continue
        if it['kind'] == 'txt' and RED.match(t):
            if cur: segs.append(cur); cur = None
            if pending: segs.append({'type': 'texto', 'disc': disc, 'items': pending}); pending = []
            cur = {'type': 'redacao', 'disc': 'LP', 'num': 0, 'items': [it]}; continue
        m = HDR.match(t) if it['kind'] == 'txt' else None
        if m:
            n = int(m.group(1))
            if tag in FIRSTMA and n == 1 and not seen_lp: disc = 'MA'
            if tag == 'PS2016': disc = 'MA' if n <= 15 else 'LP'
            seen_lp.add(n)
            if cur:
                # separa a cauda (texto-base da próxima) do fim da questão atual
                body = cur['items']
                first_item = next((i for i, x in enumerate(body) if x['kind'] == 'txt' and re.match(r'^\s*(A\s*\(|a\)\s*\(|A\)\s|A\.\s*\S|\d{2}\s*-\s*A\b|I\s*[\.\-–]\s)', x['text'])), None)
                mk = None
                if first_item is not None:
                    mk = next((i for i in range(first_item + 1, len(body)) if body[i]['kind'] == 'txt' and re.match(r'^\W*(LEIA O|Leia o|Leia a|Leia os|Leia as|Leia com|TEXTO\s*\d|TEXTO\s+[IVX]+\b|Texto\s+[IVX\d]+\s*$|Considere o texto|Atente|Analise a imagem|Os dois textos|O cartaz a seguir|O texto a seguir)', body[i]['text'])), None)
                if mk is not None and cur['type'] == 'questao':
                    cur['items'] = body[:mk]
                    segs.append(cur)
                    segs.append({'type': 'texto', 'disc': disc, 'items': body[mk:]})
                    pending = []
                    cur = {'type': 'questao', 'disc': disc, 'num': n, 'items': [it]}
                    continue
                last_alt = max([i for i, x in enumerate(body) if x['kind'] == 'txt' and ALT.match(x['text'])], default=None)
                if last_alt is not None and cur['type'] == 'questao':
                    j = last_alt + 1
                    while j < len(body):
                        a, b = body[j - 1], body[j]
                        if a['page'] == b['page'] and b['col'] == a['col'] and 0 <= b['bbox'][1] - a['bbox'][3] < 6 and b['kind'] == 'txt' and not re.match(r'^\W*(Leia|LEIA|Texto|TEXTO|Atente|Analise|Os dois|O cartaz|O texto)', b['text']):
                            j += 1
                        else:
                            break
                    tail = body[j:]
                    cur['items'] = body[:j]
                    segs.append(cur)
                    if any(x['kind'] == 'img' for x in tail) or sum(len(x['text']) for x in tail) > 60:
                        segs.append({'type': 'texto', 'disc': disc, 'items': tail})
                else:
                    segs.append(cur)
            elif pending:
                segs.append({'type': 'texto', 'disc': disc, 'items': pending})
            pending = []
            cur = {'type': 'questao', 'disc': disc, 'num': n, 'items': [it]}
        else:
            if cur is None:
                pending.append(it)
            else:
                cur['items'].append(it)
    if cur: segs.append(cur)
    # texto + recortes
    res = []
    ti = 0
    for s in segs:
        txt_items = [x for x in s['items'] if x['kind'] == 'txt']
        text = '\n'.join(x['text'] for x in txt_items).strip()
        if s['type'] == 'texto' and len(text) < 25 and not any(x['kind'] == 'img' for x in s['items']):
            continue
        has_img = any(x['kind'] == 'img' for x in s['items'])
        has_draw = any(x['kind'] == 'draw' for x in s['items'])
        # regiões por página/coluna
        regions = {}
        span = {}
        for x in s['items']:
            if x['kind'] != 'draw':
                sp = span.setdefault(x['page'], [x['bbox'][1], x['bbox'][3]])
                sp[0] = min(sp[0], x['bbox'][1]); sp[1] = max(sp[1], x['bbox'][3])
        def keep(x):
            if x['kind'] != 'draw': return True
            x0, y0, x1, y1 = x['bbox']
            if (y1 - y0) > 450 or (x1 - x0) > 520 or x['page'] not in span: return False
            cy = (y0 + y1) / 2
            return span[x['page']][0] - 30 <= cy <= span[x['page']][1] + 30
        s['items'] = [x for x in s['items'] if keep(x)]

        figs = []
        byp = {}
        for x in s['items']:
            byp.setdefault(x['page'], []).append(x)
        for pno, its in byp.items():
            pg = d[pno]
            W, H = pg.rect.width, pg.rect.height
            tx = [x for x in its if x['kind'] == 'txt']
            if not tx: continue
            rx0 = min(x['bbox'][0] for x in tx) - 30; rx1 = max(x['bbox'][2] for x in tx) + 30
            ry0 = min(x['bbox'][1] for x in tx) - 40; ry1 = max(x['bbox'][3] for x in tx) + 40
            boxes = []
            for x in its:
                if x['kind'] == 'img':
                    boxes.append([*x['bbox'], 1, 1])
            if pno not in PCACHE:
                dr = [list(g['rect']) for g in pg.get_drawings()]
                ln = []
                for b in pg.get_text('dict')['blocks']:
                    for l in b.get('lines', []):
                        t = ''.join(sp['text'] for sp in l['spans']).strip()
                        if t: ln.append((list(l['bbox']), t))
                PCACHE[pno] = (dr, ln)
            dr, ln = PCACHE[pno]
            for r in dr:
                w, h = r[2] - r[0], r[3] - r[1]
                if w > 0.9 * W or h > 0.8 * H or h > 450 or w > 520: continue
                if min(w, h) < 4 and max(w, h) > 100: continue
                if r[1] < 0.045 * H or r[3] > 0.955 * H: continue
                cx, cy = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
                if rx0 <= cx <= rx1 and ry0 <= cy <= ry1:
                    boxes.append([*r, 0, 1])
            # cluster
            changed = True
            cl = [b[:] for b in boxes]
            while changed:
                changed = False
                out = []
                for b in cl:
                    for o in out:
                        if b[0] <= o[2] + 8 and o[0] <= b[2] + 8 and b[1] <= o[3] + 8 and o[1] <= b[3] + 8:
                            o[0] = min(o[0], b[0]); o[1] = min(o[1], b[1]); o[2] = max(o[2], b[2]); o[3] = max(o[3], b[3]); o[4] = max(o[4], b[4]); o[5] += b[5]
                            changed = True
                            break
                    else:
                        out.append(b[:])
                cl = out
            for c in cl:
                w, h = c[2] - c[0], c[3] - c[1]
                if w < 30 or h < 22 or w * h < 1500: continue
                inside = [t for (lb, t) in ln if lb[0] >= c[0] - 2 and lb[2] <= c[2] + 2 and lb[1] >= c[1] - 2 and lb[3] <= c[3] + 2]
                if any(re.match(r'^\W*(QUEST|Quest[ãa]o\s*\d|[A-E][\.\)]\s|[A-E]\s*\(\s*\)|[a-e]\)\s*\()', t) for t in inside): continue
                if not c[4] and sum(len(t) for t in inside) > 700: continue
                if not c[4] and c[5] <= 4 and sum(len(t) for t in inside) > 120: continue
                # labels
                for (lb, t) in ln:
                    if len(t) > 40: continue
                    lcx, lcy = (lb[0] + lb[2]) / 2, (lb[1] + lb[3]) / 2
                    if c[0] - 45 <= lcx <= c[2] + 45 and c[1] - 14 <= lcy <= c[3] + 14 and not re.match(r'^\W*(Quest|QUEST|[A-E]\s*\(|[a-e]\)|\d{2}\s*-)', t):
                        c[0] = min(c[0], lb[0]); c[1] = min(c[1], lb[1]); c[2] = max(c[2], lb[2]); c[3] = max(c[3], lb[3])
                if not c[4]:
                    ov = [t for (lb, t) in ln if lb[0] < c[2] and lb[2] > c[0] and lb[1] < c[3] and lb[3] > c[1]]
                    if any(re.match(r'^\W*(QUEST|Quest[ãa]o\s*\d|[A-E][\.\)]\s|[A-E]\s*\(|[a-e]\)\s*\(|\d{2}\s*-\s*[A-E])', t) for t in ov): continue
                rect = f.Rect(max(c[0] - 3, 0), max(c[1] - 3, 0), min(c[2] + 3, W), min(c[3] + 3, H))
                figs.append({'page': pno, 'rect': [round(v, 1) for v in rect], 'raster': bool(c[4])})
        s['figs'] = figs
        for x in s['items']:
            key = (x['page'], x['col'] if x['col'] != 'F' else 'F')
            r = regions.setdefault(key, list(x['bbox']))
            r[0] = min(r[0], x['bbox'][0]); r[1] = min(r[1], x['bbox'][1]); r[2] = max(r[2], x['bbox'][2]); r[3] = max(r[3], x['bbox'][3])
        # ordena regiões na ordem do fluxo
        keys = []
        for x in s['items']:
            k = (x['page'], x['col'] if x['col'] != 'F' else 'F')
            if k not in keys: keys.append(k)
        # funde regiões F com L/R da mesma página (mantém simples: um recorte por página)
        pages = []
        for k in keys:
            if k[0] not in [p[0] for p in pages]:
                pages.append([k[0], list(regions[k])])
            else:
                for p in pages:
                    if p[0] == k[0]:
                        r = regions[k]; p[1] = [min(p[1][0], r[0]), min(p[1][1], r[1]), max(p[1][2], r[2]), max(p[1][3], r[3])]
        if s['type'] == 'questao':
            sid = f"{tag}-{s['disc']}-{s['num']:02d}"
        elif s['type'] == 'redacao':
            sid = f"{tag}-RED"
        else:
            ti += 1; sid = f"{tag}-TX{ti:02d}"
        crops = []
        for k, (pno, r) in enumerate(pages):
            pg = d[pno]
            rect = f.Rect(max(r[0] - 4, 0), max(r[1] - 4, 0), min(r[2] + 4, pg.rect.width), min(r[3] + 4, pg.rect.height))
            if rect.height < 8: continue
            fn = f'{sid}_{k + 1}.png'
            crops.append({'file': fn, 'page': pno + 1, 'rect': [round(v, 1) for v in rect]})
        res.append({'id': sid, 'type': s['type'], 'disc': s['disc'], 'num': s.get('num'), 'text': text,
                    'has_img': has_img, 'has_draw': has_draw, 'crops': crops, 'figs': s['figs']})
    return res

if __name__ == '__main__':
    allres = {}
    for p in sorted(glob.glob('02_PROVAS/*/Prova_6ano_PS*.pdf')):
        if 'caderno' in p: continue
        tag = 'PS' + re.search(r'PS(\d{4})', p).group(1)
        r = segment(p, tag)
        allres[tag] = r
        q = [x for x in r if x['type'] == 'questao']
        print(tag, 'questoes', len(q), 'LP', sum(1 for x in q if x['disc'] == 'LP'), 'MA', sum(1 for x in q if x['disc'] == 'MA'),
              'textos', sum(1 for x in r if x['type'] == 'texto'), 'redacao', sum(1 for x in r if x['type'] == 'redacao'))
    json.dump(allres, open(os.path.join(OUT, 'segfigs.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
