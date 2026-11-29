# -*- coding: utf-8 -*-
"""Exporta o banco consolidado (mesmo pré-processamento do DOCX) para JSON estruturado da plataforma
e gera o relatório de auditoria estrutural. Uso (a partir da pasta do projeto):
    python -I export_platform.py <pasta_saida_dados> <pasta_saida_midia>
"""
import os, sys, json, re, shutil, hashlib, collections
SP = os.path.dirname(os.path.abspath(__file__))
OUTD, OUTM = sys.argv[1], sys.argv[2]
LP_ = lambda x: chr(92) * 2 + '?' + chr(92) + os.path.abspath(x).replace('/', chr(92))
src = open(os.path.join(SP, 'build_docx.py'), encoding='utf-8').read()
cut = src.index('# ------------------------------------------------------------------ docx helpers')
sys.argv = ['build_docx.py', 'unused.docx']
G = {'__file__': os.path.join(SP, 'build_docx.py'), '__name__': 'bd'}
exec(compile(src[:cut], 'build_docx.py', 'exec'), G)
SEGS, SEGT, FIGS, CTX, OV = G['SEGS'], G['SEGT'], G['FIGS'], G['CTX'], G['OV']
meta, gab_orig, strip_header, is_alt, fmt_alt, arrange = G['meta'], G['gab_orig'], G['strip_header'], G['is_alt'], G['fmt_alt'], G['arrange']
REP, REF, SKIP_SEG, NOVAS, TXN, NOTAS, TAGS, PDF = G['REP'], G['REF'], G['SKIP_SEG'], G['NOVAS'], G['TXN'], G['NOTAS'], G['TAGS'], G['PDF']
lp_has_image, ano_letivo, strip_instr, ctx_numbers, CAT = G['lp_has_image'], G['ano_letivo'], G['strip_instr'], G['ctx_numbers'], G['CAT']
os.makedirs(LP_(OUTD), exist_ok=True); os.makedirs(LP_(OUTM), exist_ok=True)
ISSUES = []
# linhas que são só rótulos de medidas das figuras (ex.: "4 cm 3 cm 4 cm"), já visíveis na própria figura
ROTULOS_FIG = re.compile(r'^\s*(?:\d+(?:[.,]\d+)?\s*(?:cm|m|km|mm|dm)[²³]?\s*)+$')
def issue(qid, sev, msg): ISSUES.append({'id': qid, 'gravidade': sev, 'descricao': msg})

def pages(i):
    s = SEGS[i]; return sorted({c['page'] for c in s['crops']})

def pdf_rel(tag):
    return PDF[tag].split('02_PROVAS/')[-1]

# ------------------------------------------------------------------ mídia
MEDIA = {}
def media(name, path, raster):
    if name in MEDIA: return MEDIA[name]
    from PIL import Image
    im = Image.open(path).convert('RGB')
    fn = name + ('.jpg' if raster else '.png')
    out = os.path.join(OUTM, fn)
    if raster: im.save(LP_(out), 'JPEG', quality=84, optimize=True)
    else: im.save(LP_(out), 'PNG', optimize=True)
    MEDIA[name] = {'src': 'media/' + fn, 'w': im.size[0], 'h': im.size[1]}
    return MEDIA[name]

def figs_of(i):
    return [media(n, p, r) for (n, p, r, w, h) in FIGS.get(i, [])]

# ------------------------------------------------------------------ textos de apoio
TEXTOS = {}
def add_texto_seg(i):
    if i in TEXTOS: return i
    s = SEGS[i] if i in SEGS else None
    tag = i[:6]
    if i == 'PS2018-TX06B':
        base = 'PS2018-TX06'
    else:
        base = i
    pg = pages(base)
    rec = {'id': i, 'prova': tag, 'arquivo': pdf_rel(tag), 'pagina': pg[0] if pg else None, 'figuras': [], 'imagemOmitida': False}
    if i in REP:
        rec.update(tipo='integral', titulo=None, conteudo=SEGT[i], credito=REP[i])
    elif i in REF:
        tit, res, img = REF[i]
        rec.update(tipo='resumo', titulo=tit, conteudo=res, credito='Texto de terceiros não reproduzido (direitos autorais).',
                   imagemOmitida=bool(img or lp_has_image(SEGS[base])))
    else:  # Matemática: contexto reproduzido
        lines = [l for l in strip_instr(SEGT[i].split('\n')) if not ROTULOS_FIG.match(l)]
        rec.update(tipo='integral', titulo=None, conteudo='\n'.join(lines), credito=None, figuras=figs_of(i))
        if i in OV['descricao_figura_excluida']:
            rec['conteudo'] += '\n' + OV['descricao_figura_excluida'][i]; rec['imagemOmitida'] = True
    TEXTOS[i] = rec
    return i

for tid, t in TXN.items():
    TEXTOS[tid] = {'id': tid, 'prova': tid.split('-')[1] if tid.count('-') >= 2 else None, 'tipo': 'novo', 'titulo': t['titulo'],
                   'conteudo': t['texto'], 'credito': 'Texto elaborado para este banco de questões.', 'arquivo': None, 'pagina': None,
                   'figuras': [], 'imagemOmitida': False}

# textos LP por questão: números explícitos ou último texto anterior
LPTX = collections.defaultdict(list)
for tag in TAGS:
    L = [s for s in G['SEG'][tag] if s['disc'] == 'LP' or s['type'] == 'redacao']
    current = None
    explicit = {}
    for s in L:
        if s['type'] == 'texto' and s['id'] not in SKIP_SEG:
            nums = ctx_numbers(SEGT[s['id']])
            for n in nums: explicit.setdefault(n, []).append(s['id'])
    for s in L:
        i = s['id']
        if s['type'] == 'texto':
            if i not in SKIP_SEG: current = i
            if i == 'PS2018-TX06': current = 'PS2018-TX06B'
            continue
        if s['type'] != 'questao': continue
        ids = explicit.get(s['num']) or ([current] if current else [])
        LPTX[i] = ids
# a questão 08 de 2018 tem o enunciado dentro de TX06 (já incorporado) e usa o Texto I (Scliar)
LPTX['PS2018-LP-08'] = ['PS2018-TX04']

# ------------------------------------------------------------------ parse de questões originais
ITEM_RE = re.compile(r'^\s*(\d{2}-[A-E])\s*(.*)$')
OLD_RE = re.compile(r'^\s*([A-E])\.\s*(.*)$')

def parse_original(i):
    s = SEGS[i]
    text = strip_header(SEGT[i])
    g, fonte_txt = gab_orig(i)
    lines = [l for l in text.split('\n') if l.strip()]
    q = {'enunciado': '', 'alternativas': [], 'itens': [], 'rodape': ''}
    if i.endswith('RED') or meta(i)['as'] == 'Produção textual':
        q['tipo'] = 'red'; q['enunciado'] = '\n'.join(lines); return q, g, fonte_txt
    is_ce = g not in ('ANULADA', '—', '?') and ',' in g
    pre, alts, post = [], [], []
    zone = 0
    for l in lines:
        if is_ce:
            m = ITEM_RE.match(l) or OLD_RE.match(l)
            if m and zone < 2:
                alts.append([m.group(1)[-1], m.group(2).strip()]); zone = 1; continue
        else:
            if is_alt(l) and zone < 2:
                fa = fmt_alt(l); alts.append([fa[0], fa[3:].strip()]); zone = 1; continue
        if zone == 0: pre.append(l)
        elif zone == 1:
            if re.match(r'^[a-z0-9(“"\[]', l) or (alts and not re.search(r'[.!?)”"]$', alts[-1][1])):
                alts[-1][1] = (alts[-1][1] + ' ' + l).strip()
            elif re.match(r'^\*?Vocabulário|^\*', l):
                zone = 2; post.append(l)
            else:
                alts[-1][1] = (alts[-1][1] + '\n' + l).strip()
        else: post.append(l)
    pre = [l for l in pre if not ROTULOS_FIG.match(l)]
    if is_ce and not pre: pre = ['Julgue cada item a seguir como certo (C) ou errado (E).']
    q['enunciado'] = '\n'.join(pre); q['rodape'] = '\n'.join(post)
    if is_ce:
        q['tipo'] = 'ce'; q['itens'] = [{'rotulo': a[0], 'texto': a[1]} for a in alts]
    else:
        q['tipo'] = 'me'; q['alternativas'] = [{'letra': a[0], 'texto': a[1]} for a in alts]
    return q, g, fonte_txt

DIFS = {'Fácil': 1, 'Médio': 2, 'Difícil': 3}
QUESTOES = []
for tag in TAGS:
    for s in G['SEG'][tag]:
        i = s['id']
        if s['type'] not in ('questao', 'redacao') or i in SKIP_SEG: continue
        if s['type'] == 'redacao' and len(s['text']) <= 60: continue
        m = meta(i)
        body, g, fonte_txt = parse_original(i)
        disc = 'LP' if (s['disc'] == 'LP' or s['type'] == 'redacao') else 'MA'
        status = 'ok'
        if g == 'ANULADA': status = 'anulada'
        elif body['tipo'] == 'red': status = 'discursiva'
        elif g in ('?',): status = 'indeterminada'
        if i == 'PS2016-LP-22': status = 'defeituosa'
        gab = None
        if status == 'ok':
            gab = g.split(',') if body['tipo'] == 'ce' else g
        textos = [add_texto_seg(t) for t in (LPTX.get(i, []) if disc == 'LP' else CTX.get(i, []))]
        pg = pages(i)
        q = {'id': i, 'origem': 'real', 'prova': tag, 'ano': int(tag[2:]), 'anoLetivo': int(ano_letivo(tag)),
             'disciplina': disc, 'numero': s['num'] if s['type'] == 'questao' else None,
             'assunto': m['as'], 'subassunto': m['sub'], 'dificuldade': m['dif'] if m['dif'] in DIFS else 'Médio',
             'tipo': body['tipo'], 'enunciado': body['enunciado'], 'alternativas': body['alternativas'], 'itens': body['itens'],
             'rodape': body['rodape'], 'gabarito': gab, 'gabaritoFonte': 'oficial' if i in CAT else ('proposto' if body['tipo'] != 'red' else None),
             'status': status, 'resolucao': None, 'nota': NOTAS.get(i), 'textos': textos,
             'figuras': figs_of(i) if disc == 'MA' else [],
             'imagemOmitida': bool(disc == 'LP' and lp_has_image(s) and body['tipo'] != 'red'),
             'fonte': {'arquivo': pdf_rel(tag), 'pagina': pg[0] if pg else None}, 'baseId': None}
        QUESTOES.append(q)
        for k, n in enumerate(NOVAS[i]):
            nid = f'{i}-N{k + 1}'
            nq = {'id': nid, 'origem': 'inedita', 'prova': tag, 'ano': int(tag[2:]), 'anoLetivo': int(ano_letivo(tag)),
                  'disciplina': disc, 'numero': None, 'assunto': m['as'], 'subassunto': m['sub'],
                  'dificuldade': q['dificuldade'], 'tipo': n['f'], 'enunciado': n['e'].strip(), 'alternativas': [], 'itens': [],
                  'rodape': '', 'gabarito': None, 'gabaritoFonte': 'elaborado', 'status': 'ok', 'resolucao': n.get('r') or None,
                  'nota': None, 'textos': OV.get('textos_extra', {}).get(nid) or ([n['t']] if n.get('t') else []), 'figuras': [], 'imagemOmitida': False,
                  'fonte': None, 'baseId': i}
            if n['f'] == 'me':
                alts, gg = arrange(n, f'{i}-{k}')
                nq['alternativas'] = [{'letra': L, 'texto': a} for L, a in zip('ABCDE', alts)]; nq['gabarito'] = gg
            elif n['f'] == 'ce':
                nq['itens'] = [{'rotulo': str(j), 'texto': t} for j, t in enumerate(n['i'], 1)]; nq['gabarito'] = n['g'].split(',')
            else:
                nq['status'] = 'discursiva'
            QUESTOES.append(nq)

for q in QUESTOES:
    blob = q['enunciado'] + ' '.join(a['texto'] for a in q['alternativas']) + ' '.join(t['texto'] for t in q['itens'])
    q['dependeOriginal'] = bool(q['origem'] == 'real' and (q['imagemOmitida'] or 'trecho da letra suprimido' in blob
                                or any(TEXTOS[t]['tipo'] == 'resumo' or TEXTOS[t]['imagemOmitida'] for t in q['textos'])))

# ------------------------------------------------------------------ auditoria estrutural
ids = [q['id'] for q in QUESTOES]
assert len(ids) == len(set(ids))
seen_text = {}
for q in QUESTOES:
    i = q['id']
    if q['tipo'] == 'me' and q['status'] in ('ok', 'anulada', 'defeituosa', 'indeterminada'):
        letters = [a['letra'] for a in q['alternativas']]
        if letters != list('ABCDE'): issue(i, 'alta', f'alternativas fora do padrão A–E: {letters}')
        if any(not a['texto'].strip() for a in q['alternativas']): issue(i, 'alta', 'alternativa vazia')
        if q['status'] == 'ok' and q['gabarito'] not in letters: issue(i, 'alta', f'gabarito {q["gabarito"]} inexistente')
        txts = [re.sub(r'\s+', ' ', a['texto'].lower()).strip(' .') for a in q['alternativas']]
        if len(set(txts)) < len(txts) and q['status'] != 'defeituosa':
            if i in ('PS2015-MA-15', 'PS2017-MA-02'):
                issue(i, 'media', 'prova original com duas alternativas idênticas (conferido no PDF); a alternativa correta é única, a questão continua válida')
            elif q['status'] == 'anulada':
                issue(i, 'media', 'alternativas idênticas na prova original; questão anulada pela banca (fora dos simulados)')
            elif 'trecho da letra suprimido' in ' '.join(txts):
                issue(i, 'media', 'alternativas são trechos de letra de canção (não reproduzidos): resolver com a prova original; fora dos simulados')
            else:
                issue(i, 'alta', 'alternativas repetidas')
    if q['tipo'] == 'ce':
        if not q['itens']: issue(i, 'alta', 'itens C/E não encontrados')
        if q['status'] == 'ok' and len(q['gabarito']) != len(q['itens']):
            issue(i, 'alta', f'nº de itens ({len(q["itens"])}) ≠ nº de respostas ({len(q["gabarito"])})')
    if not q['enunciado'].strip() and q['tipo'] != 'ce': issue(i, 'media', 'enunciado vazio')
    for t in q['textos']:
        if t not in TEXTOS: issue(i, 'alta', f'texto {t} ausente')
    key = re.sub(r'\W+', '', (q['enunciado'] + ''.join(a['texto'] for a in q['alternativas']) + ''.join(t['texto'] for t in q['itens'])).lower())
    if len(key) > 40:
        if key in seen_text: issue(i, 'media', f'possível duplicata de {seen_text[key]}')
        else: seen_text[key] = i
    if q['status'] == 'anulada': issue(i, 'info', 'questão anulada no gabarito oficial: mantida para consulta, fora dos simulados')
    if q['status'] == 'defeituosa': issue(i, 'info', 'alternativas idênticas no PDF oficial: questão sem resposta possível, fora dos simulados')
    if q['status'] == 'indeterminada': issue(i, 'info', 'resposta não determinável com segurança: fora dos simulados')
    if q['imagemOmitida']: issue(i, 'info', 'contém imagem de terceiros não reproduzida; consultar PDF original')
for t in TEXTOS.values():
    if t['tipo'] == 'resumo': issue(t['id'], 'info', 'texto-base de terceiros apresentado como resumo + referência')

json.dump(QUESTOES, open(LP_(os.path.join(OUTD, 'questoes.json')), 'w', encoding='utf-8'), ensure_ascii=False)
json.dump(TEXTOS, open(LP_(os.path.join(OUTD, 'textos.json')), 'w', encoding='utf-8'), ensure_ascii=False)
json.dump(ISSUES, open(LP_(os.path.join(OUTD, 'auditoria_estrutural.json')), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
c = collections.Counter((q['origem'], q['disciplina'], q['tipo'], q['status']) for q in QUESTOES)
print('questoes', len(QUESTOES), 'textos', len(TEXTOS), 'midia', len(MEDIA))
for k, v in sorted(c.items()): print(' ', k, v)
sev = collections.Counter(x['gravidade'] for x in ISSUES); print('issues', dict(sev))
for x in ISSUES:
    if x['gravidade'] != 'info': print('  ', x)
