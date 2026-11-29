# -*- coding: utf-8 -*-
"""Gera o Banco de Questões consolidado (DOCX). Executar a partir da pasta do projeto."""
import json, os, re, sys, glob, random, hashlib, collections, datetime
from PIL import Image
from docx import Document
from docx.shared import Pt, Cm, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

SP = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SP)
sys.stdout.reconfigure(encoding='utf-8')
from clean import clean
from textos_lp import REP, SKIP, REF, LYRIC_Q
import validate

OUT = sys.argv[1]
SEG = json.load(open(os.path.join(SP, 'seg', 'segfigs.json'), encoding='utf-8'))
OV = json.load(open(os.path.join(SP, 'overrides.json'), encoding='utf-8'))
CAT = {x['id'][4:]: x for x in json.load(open(os.path.join(SP, 'ref', 'questoes_catalogo_6ano_2019_2026.json'), encoding='utf-8'))}
TAGS = sorted(SEG)
PDF = {}
for p in glob.glob('02_PROVAS/*/Prova_6ano_PS*.pdf'):
    if 'caderno' in p: continue
    PDF['PS' + re.search(r'PS(\d{4})', p).group(1)] = p.replace('\\', '/')
DATA = {t: validate.load(t) for t in TAGS}   # (orig, novas, textos, notas)
FIGDIR = os.path.join(SP, 'figs')
IMGOUT = os.path.join(SP, 'docimg'); os.makedirs(IMGOUT, exist_ok=True)
LOG = []

# ------------------------------------------------------------------ texto
SUP = str.maketrans('0123456789', '⁰¹²³⁴⁵⁶⁷⁸⁹')
SYM = {0xf0b4: '×', 0xf0b8: '÷', 0xf02d: '−', 0xf0a7: '•', 0xf0fc: '•', 0xf0e0: '→', 0xf0b0: '°', 0xf0b7: '•', 0xf0d8: '', 0xf0d7: '•'}

def map_glyphs(t):
    t = re.sub('[\\s]*[][ ]*', '', t)
    t = re.sub('(?m)^[ ]*[ ]*', '', t)
    t = re.sub(r'([\w\)\]])([଴-ଽ]+)', lambda m: m.group(1) + ''.join(str(ord(c) - 0x0b34) for c in m.group(2)).translate(SUP), t)
    t = re.sub(r'[଴-ଽ]', lambda m: str(ord(m.group()) - 0x0b34), t)
    out = []
    for ch in t:
        o = ord(ch)
        if 0xf000 <= o <= 0xf0ff:
            if o in SYM: out.append(SYM[o])
            elif 0x20 <= o - 0xf000 < 0x7f: out.append(chr(o - 0xf000))
        elif 0xe000 <= o <= 0xf8ff: pass
        else: out.append(ch)
    return ''.join(out)


E_FULL = {
    'PS2026-LP-07': 'Lucas perde a partida; Rafael se recusa a voltar ao jogo; a professora cancela o torneio; os pais de Lucas reclamam do resultado.',
    'PS2026-MA-22': 'O campo de futebol americano tem área aproximadamente 50% menor que o campo padrão FIFA.',
    'PS2026-MA-16': '38.', 'PS2026-MA-17': 'dezembro.', 'PS2026-MA-19': '25 litros de gasolina.', 'PS2026-MA-23': 'R$ 46,00',
    'PS2026-MA-24': 'I, II e III.', 'PS2026-MA-25': '26 800.', 'PS2026-MA-27': '12 cm².', 'PS2026-MA-29': 'I, II e III.',
    'PS2026-LP-14': 'apenas II e III.',
}

def repair_alts(raw, sid):
    """Prova de 2026: o PDF grava o texto da alternativa (iniciado por ')') antes do rótulo 'X ('."""
    if not sid.startswith('PS2026') or sid not in E_FULL and not re.search(r'(?m)^\s*\)\s', raw):
        return raw
    out, alts, pending, waiting, last = [], {}, None, None, None
    for l in raw.split('\n'):
        st = l.strip()
        if not st: continue
        m = re.match(r'^([A-E])\s*\(\s*(\))?\s*(.*)$', st)
        if m and (m.group(3) == '' or m.group(2)):
            L, rest = m.group(1), m.group(3).strip()
            if rest.startswith(')'): rest = rest[1:].strip()
            if rest: alts[L] = rest; last = L; waiting = None
            elif pending is not None: alts[L] = pending; pending = None; last = L; waiting = None
            else: alts[L] = ''; waiting = L; last = L
            continue
        if st.startswith(')'):
            c = st[1:].strip()
            if waiting: alts[waiting] = c; last = waiting; waiting = None
            else: pending = c; last = None
            continue
        if last and not pending: alts[last] = (alts[last] + ' ' + st).strip()
        elif pending is not None: pending = pending + ' ' + st
        else: out.append(l)
    if sid in E_FULL: alts['E'] = E_FULL[sid]
    for L in 'ABCDE':
        if L in alts: out.append(f'{L} ( ) {alts[L]}')
    return '\n'.join(out)

JUNK = re.compile(r'(PROCESSO SELETIVO 20\d\d|FOLHA DE RESPOSTAS?|\bRASCUNHO\b|INSTRUÇÕES|Orientações ao candidato)')

def norm(raw):
    t = map_glyphs(clean(raw))
    m = JUNK.search(t)
    if m: t = t[:m.start()]
    lines = []
    for l in t.split('\n'):
        l = l.strip()
        m = re.match(r'^\)\s*(.*?)\s+([A-E])\s*\(\s*(.*)$', l)
        if m: l = f'{m.group(2)} ( ) {m.group(1)} {m.group(3)}'.strip()
        if not l: continue
        l = re.sub(r'\s{2,}', ' ', l)
        if re.fullmatch(r'\d{2}-[A-E]', l) and lines and not re.match(r'^\d{2}-[A-E]b', lines[-1]):
            lines[-1] = l + ' ' + lines[-1]; continue
        lines.append(l)
    return '\n'.join(lines).strip()

def strip_header(t):
    return re.sub(r'^\W*(?:QUEST[ÃA]O|Quest[ãa]o)\s*0?\d{1,2}\b\s*[:.\-–]?\s*', '', t).strip()

INSTR = re.compile(r'^(Em cada questão|Considerando-se as informações|Considerando as informações|Leia o texto|LEIA O TEXTO|Leia com atenção|Leia a tabela|Leia as tirinhas|Considere o texto|Texto para as questões|Os dois textos|Atente|Analise a imagem)', re.I)

def strip_instr(lines):
    out = []
    for l in lines:
        if INSTR.match(l):
            r = re.sub(r'^Em cada questão[^.]*\.\s*', '', l)
            if r == l:
                r = re.sub(r'(?i)^[^:]*?quest(?:ão|ões|ao|oes)\s+(?:de\s+)?\d{1,2}(?:\s*(?:,|e|a|à|até)\s*\d{1,2})*\s*[:.]?\s*', '', l)
            if r == l or len(r) < 20: continue
            l = r
        out.append(l)
    return out

def redact(t):
    def rep(m):
        return '“[trecho da letra suprimido — ver prova original]”' if len(m.group(1).split()) >= 4 else m.group(0)
    t = re.sub(r'“([^”]{0,500})”', rep, t)
    return re.sub(r'"([^"]{0,500})"', rep, t)

ALTL = re.compile(r'^\s*([A-Ea-e])\s*[\.\)]?\s*\(\s*\)\s*')

def fmt_alt(l):
    m = ALTL.match(l)
    if m: return m.group(1).upper() + ') ' + l[m.end():].strip()
    return l

def is_alt(l):
    return bool(ALTL.match(l)) or bool(re.match(r'^\s*(\d{2}-[A-E]|[A-E][\.\)]\s)', l))

# ------------------------------------------------------------------ pré-processamento
SEGT = {}   # id -> texto normalizado
SEGS = {}   # id -> seg
for tag in TAGS:
    for s in SEG[tag]:
        SEGS[s['id']] = s
        SEGT[s['id']] = norm(repair_alts(s['text'], s['id']) if s['type'] == 'questao' else s['text'])
# correções pontuais de segmentação
def app(i, extra): SEGT[i] = SEGT[i].rstrip() + ' ' + extra.strip()
app('PS2018-LP-04', SEGT['PS2018-TX05'])
t6 = SEGT['PS2018-TX06']; k = t6.find('TEXTO II')
app('PS2018-LP-08', t6[:k] if k > 0 else t6)
app('PS2021-LP-06', SEGT['PS2021-TX03'])
for i, extra in OV['append'].items(): SEGT[i] = SEGT[i].rstrip() + extra
for i, t in OV['texto'].items(): SEGT[i] = t
for i, rx in OV.get('remover_linhas', {}).items():
    SEGT[i] = '\n'.join(l for l in SEGT[i].split('\n') if not re.match(rx, l.strip()))
for i, reps in OV.get('rep', {}).items():
    for a, b in reps:
        pat = r'\s*'.join(re.escape(w) for w in a.split())
        new, n = re.subn(pat, b.replace('\\', '\\\\'), SEGT[i], count=1)
        if not n: raise SystemExit(f'rep não encontrado: {i}: {a!r}\n{SEGT[i][-400:]!r}')
        SEGT[i] = new
for i, s_ in SEGS.items():
    if s_['disc'] == 'MA' and i not in OV['texto']:
        SEGT[i] = re.sub(r'\b((?:c|d|k|h)?m)([23])\b', lambda m: m.group(1) + m.group(2).translate(SUP), SEGT[i])
        SEGT[i] = SEGT[i].replace('CO2', 'CO₂')
SKIP_SEG = {'PS2018-TX05', 'PS2018-TX06', 'PS2021-TX03', 'PS2026-TX09', 'PS2013-TX04', 'PS2014-TX04', 'PS2024-TX04',
            'PS2025-TX06', 'PS2026-TX05', 'PS2024-TX07', 'PS2026-TX10', 'PS2019-TX05'} | SKIP
for q in LYRIC_Q: SEGT[q] = redact(SEGT[q])

# ------------------------------------------------------------------ figuras (apenas Matemática)
EXCL = set(OV['excluir_figuras'])
FIGS = {}
used = collections.defaultdict(list)
def white_frac(path):
    im = Image.open(path).convert('L').resize((120, 120))
    px = list(im.getdata()); return sum(1 for v in px if v < 225) / len(px)
for tag in TAGS:
    for s in SEG[tag]:
        lst = []
        for k, fg in enumerate(s['figs']):
            name = f"{s['id']}_f{k + 1}"
            path = os.path.join(FIGDIR, name + '.png')
            if s['disc'] != 'MA' or name in EXCL or s['id'] in SKIP_SEG: continue
            w, h = Image.open(path).size
            if w >= 1200 or white_frac(path) < 0.012: LOG.append(f'figura descartada (vazia/folha): {name}'); continue
            r = fg['rect']; dup = False
            for u in used[(tag, fg['page'])]:
                ix = max(0, min(r[2], u[2]) - max(r[0], u[0])); iy = max(0, min(r[3], u[3]) - max(r[1], u[1]))
                a = min((r[2] - r[0]) * (r[3] - r[1]), (u[2] - u[0]) * (u[3] - u[1]))
                if a and ix * iy / a > 0.6: dup = True
            if dup: LOG.append(f'figura duplicada descartada: {name}'); continue
            used[(tag, fg['page'])].append(r)
            lst.append((name, path, fg['raster'], w, h))
        FIGS[s['id']] = lst

def lp_has_image(s):
    return s['has_img'] or any(f['raster'] for f in s['figs'])

# ------------------------------------------------------------------ metadados
ORDER_MA = ['Números naturais e operações', 'Potenciação', 'Múltiplos e divisores', 'Frações e números racionais',
            'Números decimais e sistema monetário', 'Porcentagem', 'Razão, proporção e divisão proporcional', 'Medidas',
            'Geometria plana', 'Geometria espacial', 'Conjuntos', 'Leitura de gráficos e tabelas', 'Raciocínio lógico']

def meta(i):
    tag = i[:6]
    c = CAT.get(i)
    if c: return {'as': c['assunto'], 'sub': c['subassunto'], 'dif': c['dificuldade']}
    m = DATA[tag][0].get(i)
    if m: return {'as': m['as'], 'sub': m['sub'], 'dif': m['dif']}
    return {'as': 'Produção textual' if i.endswith('RED') else '—', 'sub': '', 'dif': '—'}

def gab_orig(i):
    c = CAT.get(i)
    if c:
        if c['anulada'] == 'S': return 'ANULADA', 'Questão anulada no gabarito definitivo oficial.'
        return c['gabarito'], 'Gabarito oficial definitivo.'
    if i.endswith('RED'): return '—', 'Proposta de redação (correção por critérios do edital).'
    m = DATA[i[:6]][0].get(i)
    if m: return m['g'], 'Gabarito proposto pelo organizador (a banca não publicou gabarito desta prova).'
    return '?', 'Sem gabarito.'

def ano_letivo(tag):
    for k, c in CAT.items():
        if k.startswith(tag): return c['ano_letivo']
    return str(int(tag[2:]) + 1)

def qlabel(i):
    s = SEGS[i]
    if i.endswith('RED'): return f'{i[:6]} · Redação'
    return f"{i[:6]} · {'Português' if s['disc'] == 'LP' else 'Matemática'} · questão {s['num']:02d}"

NOVAS = collections.defaultdict(list)
for tag in TAGS:
    for n in DATA[tag][1]: NOVAS[n['b']].append(n)
TXN = {}
for tag in TAGS: TXN.update(DATA[tag][2])
NOTAS = {}
for tag in TAGS: NOTAS.update(DATA[tag][3])

def parse_num(x):
    m = re.fullmatch(r'\s*(?:R\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?\s*([a-zA-Zµ²³%°\s]{0,12})\.?\s*', x)
    if not m: return None
    return float(m.group(1).replace('.', '') + '.' + (m.group(2) or '0'))

def arrange(n, key):
    a, g = n['a'], n['g']
    if re.search(r'\b[A-E]\)|\b[A-E]\s*:|\b(?:em|Em|na|Na)\s+[A-E]\b|\b[A-E](?:, [A-E])* e [A-E]\b', n.get('r', '') + n['e']) or any(re.search(r'(?i)anteriores|nenhuma das', x) for x in a):
        return a, g
    nums = [parse_num(x) for x in a]
    if all(v is not None for v in nums) and len(set(nums)) == 5:
        order = sorted(range(5), key=lambda i: nums[i])
    else:
        order = list(range(5)); random.Random(int(hashlib.md5(key.encode()).hexdigest(), 16)).shuffle(order)
    return [a[i] for i in order], 'ABCDE'[order.index('ABCDE'.index(g))]

# ------------------------------------------------------------------ contextos da Matemática
def ctx_numbers(t):
    nums = set()
    for m in re.finditer(r'(?i)quest(?:ão|ões|ao|oes)\s+((?:de\s+)?\d{1,2}(?:\s*(?:,|e|a|à|até)\s*\d{1,2})*)', t):
        toks = re.findall(r'\d{1,2}|\bat[ée]\b|\bà\b|\ba\b', m.group(1))
        i = 0
        while i < len(toks):
            if toks[i].isdigit():
                if i + 2 < len(toks) and toks[i + 1] in ('a', 'à', 'até', 'ate') and toks[i + 2].isdigit():
                    nums.update(range(int(toks[i]), int(toks[i + 2]) + 1)); i += 3; continue
                nums.add(int(toks[i]))
            i += 1
    return nums

CTX = collections.defaultdict(list)
for tag in TAGS:
    L = [s for s in SEG[tag] if s['disc'] == 'MA']
    for k, s in enumerate(L):
        if s['type'] != 'texto' or s['id'] in SKIP_SEG: continue
        body = '\n'.join(strip_instr(SEGT[s['id']].split('\n')))
        if len(body) < 25 and not FIGS.get(s['id']) and s['id'] not in OV['descricao_figura_excluida']: continue
        nums = ctx_numbers(SEGT[s['id']])
        if nums:
            for q in L:
                if q['type'] == 'questao' and q['num'] in nums: CTX[q['id']].append(s['id'])
        else:
            textless = len(re.sub(r'(?m)^\(?Fonte.*$', '', body).strip()) < 25
            for q in L[k + 1:]:
                if q['type'] == 'texto' and q['id'] not in SKIP_SEG: break
                if q['type'] == 'questao':
                    CTX[q['id']].append(s['id'])
                    LOG.append(f'contexto sem números: {s["id"]} -> {q["id"]}')
                    if textless: break

# figuras impressas logo após a questão a que pertencem
for c, q in (('PS2020-TX10', 'PS2020-MA-26'), ('PS2023-TX07', 'PS2023-MA-25')):
    for k in list(CTX):
        if c in CTX[k]: CTX[k].remove(c)
    CTX[q].append(c)
SEGT['PS2023-TX07'] = 'Registro dos horários de Eduardo na semana (tabela abaixo):'

# ------------------------------------------------------------------ plano do documento
PLAN = []   # ('h1'|'h2'|'h3'|'txt'|'ref'|'q'|'nova'|'note', payload)
for tag in TAGS:
    lp = [s for s in SEG[tag] if s['disc'] == 'LP' or s['type'] == 'redacao']
    if not lp: continue
    PLAN.append(('h2', (tag, f'{tag} – Exame Intelectual {tag[2:]} (ano letivo {ano_letivo(tag)})')))
    for s in lp:
        i = s['id']
        if i in SKIP_SEG: continue
        if s['type'] == 'texto':
            if i in REP: PLAN.append(('txt', i))
            elif i in REF: PLAN.append(('ref', i))
            else:
                LOG.append(f'AVISO texto LP sem política: {i}'); PLAN.append(('ref', i))
            continue
        if s['type'] == 'redacao' and len(s['text']) <= 60: continue
        PLAN.append(('q', i))
        for k, n in enumerate(NOVAS[i]): PLAN.append(('nova', (i, k, n)))
        if i == 'PS2018-LP-08': PLAN.append(('ref', 'PS2018-TX06B'))
PLAN_LP_END = len(PLAN)
byas = collections.defaultdict(list)
for tag in TAGS:
    for s in SEG[tag]:
        if s['type'] == 'questao' and s['disc'] == 'MA': byas[meta(s['id'])['as']].append(s['id'])
for a in list(byas):
    if a not in ORDER_MA: LOG.append(f'AVISO assunto fora da ordem: {a}'); ORDER_MA.append(a)
for a in ORDER_MA:
    if not byas.get(a): continue
    PLAN.append(('h2', (None, a)))
    prev_ctx = None
    for i in byas[a]:
        cx = tuple(CTX.get(i, []))
        PLAN.append(('q', (i, cx, cx == prev_ctx and bool(cx))))
        prev_ctx = cx
        for k, n in enumerate(NOVAS[i]): PLAN.append(('nova', (i, k, n)))

# numeração
QN = 0; KEY = []   # linhas do gabarito
QNUM_ORIG = {}
for idx, (kind, p) in enumerate(PLAN):
    if kind in ('q', 'nova'):
        QN += 1
        i = p if isinstance(p, str) else p[0]
        if kind == 'q': QNUM_ORIG[i] = QN
        PLAN[idx] = (kind, p, QN)
    else:
        PLAN[idx] = (kind, p, None)
TOTAL = QN

# ------------------------------------------------------------------ docx helpers
NAVY = RGBColor(0x1F, 0x3A, 0x5F); GRAY = RGBColor(0x6B, 0x72, 0x80); GREEN = RGBColor(0x2E, 0x6B, 0x3F); BLUE = RGBColor(0x2B, 0x5C, 0xA8)
doc = Document()
st = doc.styles['Normal']; st.font.name = 'Calibri'; st.font.size = Pt(10.5)
st.element.rPr.rFonts.set(qn('w:eastAsia'), 'Calibri')
st.paragraph_format.space_after = Pt(3); st.paragraph_format.line_spacing = 1.08
for lvl, sz in ((1, 18), (2, 14), (3, 12)):
    h = doc.styles[f'Heading {lvl}']; h.font.name = 'Calibri'; h.font.size = Pt(sz); h.font.color.rgb = NAVY; h.font.bold = True
    h.element.rPr.rFonts.set(qn('w:asciiTheme'), 'minorHAnsi') if False else None
sec = doc.sections[0]
sec.page_height = Cm(29.7); sec.page_width = Cm(21.0)
for side in ('left_margin', 'right_margin'): setattr(sec, side, Cm(2.0))
sec.top_margin = Cm(1.8); sec.bottom_margin = Cm(1.8)

def field(par, code):
    r = par.add_run(); f1 = OxmlElement('w:fldChar'); f1.set(qn('w:fldCharType'), 'begin'); r._r.append(f1)
    r2 = par.add_run(); it = OxmlElement('w:instrText'); it.set(qn('xml:space'), 'preserve'); it.text = code; r2._r.append(it)
    r3 = par.add_run(); f2 = OxmlElement('w:fldChar'); f2.set(qn('w:fldCharType'), 'separate'); r3._r.append(f2)
    r4 = par.add_run('1')
    r5 = par.add_run(); f3 = OxmlElement('w:fldChar'); f3.set(qn('w:fldCharType'), 'end'); r5._r.append(f3)
    for r in (r, r2, r3, r4, r5): r.font.size = Pt(8); r.font.color.rgb = GRAY

fp = sec.footer.paragraphs[0]; fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
rr = fp.add_run('Banco de Questões CMT-PMDF · 6º ano · página '); rr.font.size = Pt(8); rr.font.color.rgb = GRAY
field(fp, 'PAGE')

def shade(cell, hexcolor):
    tcPr = cell._tc.get_or_add_tcPr(); sh = OxmlElement('w:shd')
    sh.set(qn('w:val'), 'clear'); sh.set(qn('w:color'), 'auto'); sh.set(qn('w:fill'), hexcolor); tcPr.append(sh)

def set_borders(tbl, color='C9D3E0'):
    tblPr = tbl._tbl.tblPr; b = OxmlElement('w:tblBorders')
    for e in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        el = OxmlElement(f'w:{e}'); el.set(qn('w:val'), 'single'); el.set(qn('w:sz'), '4'); el.set(qn('w:color'), color); b.append(el)
    tblPr.append(b)

def para(text='', size=None, bold=False, italic=False, color=None, indent=None, align=None, after=None, before=None, keep=False, container=None):
    p = (container or doc).add_paragraph()
    if text:
        r = p.add_run(text); r.bold = bold; r.italic = italic
        if size: r.font.size = Pt(size)
        if color: r.font.color.rgb = color
    pf = p.paragraph_format
    if indent is not None: pf.left_indent = Cm(indent)
    if align: p.alignment = align
    if after is not None: pf.space_after = Pt(after)
    if before is not None: pf.space_before = Pt(before)
    if keep: pf.keep_with_next = True
    return p

def box(title, lines, note=None, fill='EEF3F9'):
    t = doc.add_table(rows=1, cols=1); t.alignment = WD_TABLE_ALIGNMENT.CENTER; set_borders(t)
    c = t.cell(0, 0); shade(c, fill)
    p = c.paragraphs[0]; r = p.add_run(title); r.bold = True; r.font.size = Pt(9.5); r.font.color.rgb = NAVY
    for l in lines:
        q = c.add_paragraph(); q.paragraph_format.space_after = Pt(2)
        rr = q.add_run(l); rr.font.size = Pt(9.5)
    if note:
        q = c.add_paragraph(); rr = q.add_run(note); rr.italic = True; rr.font.size = Pt(8.5); rr.font.color.rgb = GRAY
    para(after=2)

IMGCACHE = {}
def add_fig(name, path, raster, w, h):
    if name not in IMGCACHE:
        im = Image.open(path).convert('RGB')
        out = os.path.join(IMGOUT, name + ('.jpg' if raster else '.png'))
        if raster: im.save(out, 'JPEG', quality=82, optimize=True)
        else: im.save(out, 'PNG', optimize=True)
        IMGCACHE[name] = out
    wi = min(w / 150.0, 6.3); hi = h / 150.0 * (wi / (w / 150.0))
    if hi > 7.0: wi = wi * 7.0 / hi
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(IMGCACHE[name], width=Inches(wi))

def body(text, figs=None, prevq=None):
    lines = [l for l in text.split('\n') if l.strip()]
    first_alt = next((k for k, l in enumerate(lines) if is_alt(l)), len(lines))
    last_alt = max([k for k, l in enumerate(lines) if is_alt(l)], default=-1); in_alt = False
    for k, l in enumerate(lines):
        if k == first_alt and figs:
            for f in figs: add_fig(*f)
            figs = None
        if prevq: l = l.replace('da questão anterior', f'da questão Q{prevq:04d}')
        if is_alt(l): para(fmt_alt(l), indent=0.6, after=1); in_alt = True
        elif k > first_alt and in_alt and re.match(r'^[a-z0-9(]', l):
            doc.paragraphs[-1].add_run(' ' + l)
        elif k > first_alt and in_alt and k < last_alt:
            para(l, indent=1.0, after=1)
        else: para(l, after=3); in_alt = False
    if figs:
        for f in figs: add_fig(*f)

def qhead(num, tag_kind, info):
    p = para(before=8, after=2, keep=True)
    r = p.add_run(f'Q{num:04d}'); r.bold = True; r.font.size = Pt(11); r.font.color.rgb = NAVY
    r = p.add_run('   [ORIGINAL]' if tag_kind == 'O' else '   [NOVA]'); r.font.size = Pt(8); r.bold = True
    r.font.color.rgb = GREEN if tag_kind == 'O' else BLUE
    r = p.add_run('   ' + info); r.font.size = Pt(8); r.font.color.rgb = GRAY

def src_note(i):
    s = SEGS[i]; pg = sorted({c['page'] for c in s['crops']})
    return f"Prova original: {PDF[i[:6]]}" + (f", p. {pg[0]}" if len(pg) == 1 else f", p. {pg[0]}–{pg[-1]}" if pg else '')

# ------------------------------------------------------------------ capa
n_orig = sum(1 for k, p, q in PLAN if k == 'q'); n_new = sum(1 for k, p, q in PLAN if k == 'nova')
para(before=120)
para('COLÉGIO MILITAR TIRADENTES – PMDF', 13, True, color=GRAY, align=WD_ALIGN_PARAGRAPH.CENTER)
para('Banco de Questões – Exame Intelectual do 6º ano', 24, True, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=6)
para('Língua Portuguesa e Matemática · Provas de 2013 a 2026', 13, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=30)
para(f'{n_orig} questões originais  +  {n_new} questões novas  =  {n_orig + n_new} questões', 14, True, align=WD_ALIGN_PARAGRAPH.CENTER)
para('Cada questão original acompanha duas questões inéditas de mesmo conteúdo, estilo e nível de dificuldade.', 10.5, italic=True, color=GRAY, align=WD_ALIGN_PARAGRAPH.CENTER, after=160)
para(f'Versão de {datetime.date.today().strftime("%d/%m/%Y")} · Documento de estudo', 9, color=GRAY, align=WD_ALIGN_PARAGRAPH.CENTER)
doc.add_page_break()

# ------------------------------------------------------------------ apresentação
doc.add_heading('Como usar este banco', 1)
for t in [
    'Este documento reúne todas as questões objetivas e propostas de redação das provas do Exame Intelectual do 6º ano do Colégio Militar Tiradentes (PMDF) de 2013 a 2026 e, para cada uma delas, duas questões novas elaboradas para treino.',
    'Numeração: todas as questões recebem um número sequencial único (Q0001, Q0002, …). Ao lado do número aparece a etiqueta [ORIGINAL] ou [NOVA] e a origem: prova, disciplina e número da questão na prova. As questões novas indicam em qual questão original se baseiam.',
    'Organização: a Parte I (Língua Portuguesa) segue a ordem de cada prova, porque as questões dependem dos textos-base. A Parte II (Matemática) está agrupada por assunto, em ordem cronológica dentro de cada assunto; quando uma questão depende de um texto de apoio, ele é repetido antes dela.',
    'Gabaritos: para não atrapalhar a resolução, as respostas estão no Anexo – Gabarito comentado, ao final, com a resolução resumida de cada questão nova e a situação de cada questão original (gabarito oficial, gabarito proposto ou questão anulada).',
    'Questões novas do tipo Certo/Errado: os itens são numerados (1, 2, 3…); no gabarito aparece a sequência correspondente (por exemplo, 1-C · 2-E · 3-C).',
]:
    para(t, after=5)
doc.add_heading('Critérios editoriais e limitações', 2)
for t in [
    'Transcrição: os enunciados e alternativas originais foram extraídos do texto dos PDFs oficiais e revisados; expressões matemáticas que o PDF não permite extrair como texto foram transcritas manualmente em notação linear (por exemplo, 3/4 para frações e 10² para potências). Figuras, tabelas, gráficos e esquemas das questões de Matemática foram recortados da prova e inseridos junto à questão correspondente.',
    'Direitos autorais: textos de domínio público (como as fábulas de Monteiro Lobato), textos institucionais e textos da própria banca são reproduzidos integralmente. Textos-base de terceiros ainda protegidos (crônicas, poemas, reportagens, sites, livros) aparecem com a referência completa, um resumo próprio e o arquivo e a página da prova original. Letras de canções não são reproduzidas e, nas questões baseadas nelas, citações longas da letra foram substituídas por um aviso. Tirinhas, cartazes, infográficos e fotografias das provas de Língua Portuguesa e as tirinhas usadas em Matemática também não são reproduzidas; o local de cada imagem na prova original é indicado. Para resolver essas questões, consulte o PDF indicado (pasta 02_PROVAS).',
    'Gabaritos de 2013 a 2018: a banca não publicou gabarito oficial dessas provas no acervo consultado. As respostas dessas questões foram resolvidas pelo organizador e estão marcadas como “gabarito proposto”. De 2019 a 2026, valem os gabaritos definitivos oficiais.',
    'Problemas nas provas originais: a questão 22 de Língua Portuguesa de 2016 (PS2016-LP-22) tem as cinco alternativas idênticas no PDF oficial, o que impossibilita a resposta; a questão 09 de 2015 (PS2015-LP-09) não tem resposta determinável com segurança. Ambas estão mantidas com nota explicativa. As questões anuladas pela banca também foram mantidas e estão identificadas no gabarito.',
    'Assuntos e níveis de dificuldade: a classificação de cada questão por assunto e dificuldade é uma análise do organizador, usada para orientar o estudo. Não é uma classificação oficial da banca.',
    'Elementos decorativos (logotipos, cabeçalhos, folhas de resposta) não foram reproduzidos.',
]:
    para(t, after=5)

# índice
doc.add_heading('Sumário', 2)
tbl = doc.add_table(rows=1, cols=3); set_borders(tbl); tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
for c, h in zip(tbl.rows[0].cells, ('Seção', 'Questões', 'Total')):
    c.text = ''; r = c.paragraphs[0].add_run(h); r.bold = True; r.font.size = Pt(9.5); shade(c, 'DCE6F2')
sections = []
cur = None
for k, p, q in PLAN:
    if k == 'h2':
        cur = [p[1], None, None, 0, 'LP' if p[0] else 'MA']; sections.append(cur)
    elif q:
        cur[1] = cur[1] or q; cur[2] = q; cur[3] += 1
for part, disc in (('PARTE I – LÍNGUA PORTUGUESA (por prova)', 'LP'), ('PARTE II – MATEMÁTICA (por assunto)', 'MA')):
    row = tbl.add_row().cells; row[0].text = ''; r = row[0].paragraphs[0].add_run(part); r.bold = True; r.font.size = Pt(9.5)
    for c in row: shade(c, 'F2F5F9')
    for name, a, b, n, d in sections:
        if d != disc: continue
        row = tbl.add_row().cells
        for c, v in zip(row, (name, f'Q{a:04d} – Q{b:04d}', str(n))):
            c.text = ''; rr = c.paragraphs[0].add_run(v); rr.font.size = Pt(9)
row = tbl.add_row().cells
for c, v in zip(row, ('Anexo – Gabarito comentado', '', '')):
    c.text = ''; rr = c.paragraphs[0].add_run(v); rr.font.size = Pt(9); rr.bold = True
for row in tbl.rows:
    row.cells[0].width = Cm(10.5); row.cells[1].width = Cm(4); row.cells[2].width = Cm(2)

# quadro-resumo por prova
doc.add_heading('Quadro-resumo por prova', 2)
cnt = collections.Counter(); cntn = collections.Counter()
for k, p, q in PLAN:
    if k == 'q':
        i = p if isinstance(p, str) else p[0]; cnt[(i[:6], 'RED' if i.endswith('RED') else SEGS[i]['disc'])] += 1
    elif k == 'nova': cntn[p[0][:6]] += 1
t2 = doc.add_table(rows=1, cols=6); set_borders(t2); t2.alignment = WD_TABLE_ALIGNMENT.CENTER
for c, h in zip(t2.rows[0].cells, ('Prova', 'Português', 'Matemática', 'Redação', 'Novas', 'Total')):
    c.text = ''; r = c.paragraphs[0].add_run(h); r.bold = True; r.font.size = Pt(9.5); shade(c, 'DCE6F2')
tot = [0] * 5
for tag in TAGS:
    v = [cnt[(tag, 'LP')], cnt[(tag, 'MA')], cnt[(tag, 'RED')], cntn[tag]]
    v.append(sum(v)); tot = [a + b for a, b in zip(tot, v)]
    row = t2.add_row().cells
    for c, x in zip(row, [tag] + [str(y) for y in v]):
        c.text = ''; rr = c.paragraphs[0].add_run(x); rr.font.size = Pt(9)
row = t2.add_row().cells
for c, x in zip(row, ['Total'] + [str(y) for y in tot]):
    c.text = ''; rr = c.paragraphs[0].add_run(x); rr.font.size = Pt(9); rr.bold = True; shade(c, 'F2F5F9')

# ------------------------------------------------------------------ corpo
NT_SHOWN = {}
KEYROWS = []
prevq = None
started_ma = False
doc.add_page_break(); doc.add_heading('PARTE I – LÍNGUA PORTUGUESA', 1)
para('Questões organizadas por prova, na ordem em que aparecem no caderno, seguidas das duas questões novas correspondentes.', 9.5, italic=True, color=GRAY)
for idx, (kind, p, num) in enumerate(PLAN):
    if idx == PLAN_LP_END and not started_ma:
        started_ma = True
        doc.add_page_break(); doc.add_heading('PARTE II – MATEMÁTICA', 1)
        para('Questões agrupadas por assunto e, dentro de cada assunto, em ordem cronológica. Cada questão original é seguida das duas questões novas correspondentes.', 9.5, italic=True, color=GRAY)
    if kind == 'h2':
        doc.add_heading(p[1], 2)
        if p[0]: para(f'Arquivo da prova: {PDF[p[0]]}', 8.5, italic=True, color=GRAY)
        continue
    if kind == 'txt':
        s = SEGS[p]; lines = SEGT[p].split('\n')
        box(f'Texto-base · {p}', lines, REP[p] + ' ' + src_note(p) + '.')
        continue
    if kind == 'ref':
        tit, res, img = REF[p] if p in REF else (p, 'Texto-base de terceiros (ver prova original).', False)
        base = 'PS2018-TX06' if p == 'PS2018-TX06B' else p
        note = 'Texto não reproduzido neste banco (direitos autorais de terceiros). '
        if img or lp_has_image(SEGS[base]): note += 'Contém imagem (não reproduzida). '
        box(f'Texto-base · {p.replace("TX06B", "TX06")} · {tit}', ['Resumo: ' + res], note + src_note(base) + '.', fill='F4F1EA')
        continue
    if kind == 'q':
        i, cx, same = (p, (), False) if isinstance(p, str) else p
        s = SEGS[i]; m = meta(i)
        info = qlabel(i) + (f' · {m["as"]}' if m['as'] else '') + (f' · {m["dif"]}' if m['dif'] and m['dif'] != '—' else '')
        if cx:
            if same:
                para(f'(Texto de apoio: o mesmo da questão anterior.)', 8.5, italic=True, color=GRAY, keep=True)
            else:
                for c in cx:
                    lines = strip_instr(SEGT[c].split('\n'))
                    lines = [re.sub(r'^(Fonte|\(?Fonte)', r'\1', l) for l in lines]
                    t = doc.add_table(rows=1, cols=1); set_borders(t); cc = t.cell(0, 0); shade(cc, 'EEF3F9')
                    r = cc.paragraphs[0].add_run(f'Texto de apoio · {c}'); r.bold = True; r.font.size = Pt(9.5); r.font.color.rgb = NAVY
                    for l in lines:
                        q = cc.add_paragraph(); rr = q.add_run(l); rr.font.size = Pt(9.5); q.paragraph_format.space_after = Pt(2)
                    if c in OV['descricao_figura_excluida']:
                        q = cc.add_paragraph(); rr = q.add_run(OV['descricao_figura_excluida'][c]); rr.italic = True; rr.font.size = Pt(8.5)
                    for f in FIGS.get(c, []):
                        name, path, raster, w, h = f
                        if name not in IMGCACHE:
                            im = Image.open(path).convert('RGB'); out = os.path.join(IMGOUT, name + ('.jpg' if raster else '.png'))
                            im.save(out, 'JPEG', quality=82, optimize=True) if raster else im.save(out, 'PNG', optimize=True); IMGCACHE[name] = out
                        wi = min(w / 150.0, 6.0); hi = h / 150.0 * wi / (w / 150.0)
                        if hi > 6.5: wi = wi * 6.5 / hi
                        q = cc.add_paragraph(); q.alignment = WD_ALIGN_PARAGRAPH.CENTER; q.add_run().add_picture(IMGCACHE[name], width=Inches(wi))
                    para(after=2)
        qhead(num, 'O', info)
        text = strip_header(SEGT[i])
        if s['disc'] == 'LP' or i.endswith('RED'):
            body(text)
            if lp_has_image(s) and not i.endswith('RED'):
                para(f'[A questão original contém imagem não reproduzida neste banco — consulte {src_note(i)[16:]}.]', 8.5, italic=True, color=GRAY)
        else:
            body(text, FIGS.get(i, []))
        if i in NOTAS: para('Nota do organizador: ' + NOTAS[i], 8.5, italic=True, color=GRAY)
        g, obs = gab_orig(i)
        if i in NOTAS: obs += ' ' + NOTAS[i]
        KEYROWS.append((num, 'ORIGINAL', qlabel(i), g, obs))
        prevq = num
        continue
    if kind == 'nova':
        i, k, n = p
        m = meta(i)
        info = f'baseada em {i}' + (f' · {m["as"]}' if m['as'] and m['as'] != '—' else '')
        extra = OV.get('textos_extra', {}).get(f'{i}-N{k + 1}')
        if extra:
            para('(Use os textos de apoio ' + ', '.join(f'{t} (antes da questão Q{NT_SHOWN[t]:04d})' if t in NT_SHOWN else t for t in extra) + '.)', 8.5, italic=True, color=GRAY, keep=True)
        if n.get('t') and not extra:
            tx = TXN[n['t']]
            if n['t'] not in NT_SHOWN:
                NT_SHOWN[n['t']] = num
                box(f'Texto de apoio (novo) · {n["t"]} · {tx["titulo"]}', tx['texto'].split('\n'), 'Texto elaborado para este banco de questões.', fill='EDF6EE')
            else:
                para(f'(Use o texto de apoio {n["t"]}, apresentado antes da questão Q{NT_SHOWN[n["t"]]:04d}.)', 8.5, italic=True, color=GRAY, keep=True)
        qhead(num, 'N', info)
        e = n['e'].replace('da questão anterior', f'da questão Q{prevq:04d}') if prevq else n['e']
        for l in e.split('\n'):
            if l.strip(): para(l.strip(), after=3)
        if n['f'] == 'me':
            alts, g = arrange(n, f'{i}-{k}')
            for L, a in zip('ABCDE', alts): para(f'{L}) {a}', indent=0.6, after=1)
            KEYROWS.append((num, 'NOVA', f'baseada em {i}', g, n.get('r', '')))
        elif n['f'] == 'ce':
            for j, it in enumerate(n['i'], 1): para(f'{j}. {it}  (  ) C  (  ) E', indent=0.6, after=1)
            KEYROWS.append((num, 'NOVA', f'baseada em {i}', ' · '.join(f'{j}-{x}' for j, x in enumerate(n['g'].split(','), 1)), n.get('r', '')))
        else:
            KEYROWS.append((num, 'NOVA', f'baseada em {i}', '—', n.get('r', '') or 'Proposta de produção textual.'))
        prevq = num

# ------------------------------------------------------------------ gabarito
doc.add_page_break(); doc.add_heading('ANEXO – GABARITO COMENTADO', 1)
para('ORIGINAL: gabarito oficial definitivo (2019–2026) ou proposto pelo organizador (2013–2018). NOVA: gabarito e resolução resumida. Nas questões Certo/Errado, cada item aparece com sua resposta.', 9, italic=True, color=GRAY)
kt = doc.add_table(rows=1, cols=4); set_borders(kt)
for c, h in zip(kt.rows[0].cells, ('Questão', 'Origem', 'Gabarito', 'Comentário')):
    c.text = ''; r = c.paragraphs[0].add_run(h); r.bold = True; r.font.size = Pt(8.5); shade(c, 'DCE6F2')
hdr = kt.rows[0]._tr; trPr = hdr.get_or_add_trPr(); th = OxmlElement('w:tblHeader'); th.set(qn('w:val'), 'true'); trPr.append(th)
for num, tk, orig, g, obs in KEYROWS:
    row = kt.add_row().cells
    vals = (f'Q{num:04d} {"[O]" if tk == "ORIGINAL" else "[N]"}', orig, g, obs)
    for c, v in zip(row, vals):
        c.text = ''; rr = c.paragraphs[0].add_run(v); rr.font.size = Pt(8)
        c.paragraphs[0].paragraph_format.space_after = Pt(0)
    if tk == 'ORIGINAL': shade(row[0], 'EAF3EC')
for row in kt.rows:
    for c, w in zip(row.cells, (Cm(2.3), Cm(4.2), Cm(2.6), Cm(7.9))): c.width = w

unused = [f[0] for lst in FIGS.values() for f in lst if f[0] not in IMGCACHE]
print('figuras não usadas:', unused)
ctx_unused = [i for i in SEGS if SEGS[i]['type']=='texto' and SEGS[i]['disc']=='MA' and i not in SKIP_SEG and not any(i in v for v in CTX.values())]
print('contextos MA não usados:', ctx_unused)
doc.save(OUT)
json.dump({'total': TOTAL, 'orig': n_orig, 'novas': n_new, 'keyrows': len(KEYROWS), 'imgs': len(IMGCACHE), 'log': LOG,
           'nt_shown': len(NT_SHOWN), 'nt_total': len(TXN)}, open(os.path.join(SP, 'build_report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('ok', TOTAL, n_orig, n_new, len(KEYROWS), 'imgs', len(IMGCACHE), 'textos novos usados', len(NT_SHOWN), '/', len(TXN))
for l in LOG: print(' ', l)
