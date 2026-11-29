# -*- coding: utf-8 -*-
"""Auditoria semântica automática das resoluções das questões inéditas:
1) avalia toda igualdade aritmética escrita na resolução (ex.: "5 × 50 + 15 = 265");
2) verifica se o valor numérico da alternativa correta aparece na resolução;
3) verifica se algum valor final da resolução coincide com outra alternativa (possível gabarito trocado)."""
import json, re, sys
sys.stdout.reconfigure(encoding='utf-8')
Q = json.load(open(sys.argv[1], encoding='utf-8'))
NUM = r'\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?'
def val(s):
    return float(s.replace('.', '').replace(',', '.'))
def nums(s):
    return [val(x) for x in re.findall(NUM, s.replace(' ', ' '))]

OPS = {'×': '*', 'x': '*', '·': '*', '÷': '/', ':': '/', '−': '-', '–': '-'}
EXPR = re.compile(r'((?:\(?\s*(?:' + NUM + r')\s*\)?\s*[+\-−–×x·÷/:]\s*)+\(?\s*(?:' + NUM + r')\s*\)?)\s*=\s*(' + NUM + r')(?!\s*[/,]\d)')
def eval_expr(e):
    t = e
    t = re.sub(NUM, lambda m: repr(val(m.group())), t)
    for k, v in OPS.items(): t = t.replace(k, v)
    if not re.fullmatch(r'[\d\.\s+\-*/()e]+', t): return None
    try: return eval(t, {'__builtins__': {}})
    except Exception: return None

flags = []
for q in Q:
    if q['origem'] != 'inedita' or q['status'] != 'ok': continue
    r = q.get('resolucao') or ''
    if not r.strip(): flags.append((q['id'], 'sem resolução')); continue
    for m in EXPR.finditer(r):
        lhs, rhs = m.group(1), m.group(2)
        v = eval_expr(lhs)
        if v is None: continue
        target = val(rhs)
        if abs(v - target) > 1e-6 * max(1, abs(target)) and abs(round(v, 2) - target) > 0.006:
            flags.append((q['id'], f'conta inconsistente: "{m.group(0).strip()}" → {round(v, 4)}'))
    if q['tipo'] == 'me':
        g = q['gabarito']; alts = {a['letra']: a['texto'] for a in q['alternativas']}
        gn = nums(alts[g])
        rn = nums(r)
        if q['disciplina'] == 'MA' and gn and len(alts[g]) < 40:
            if not any(abs(x - y) < 1e-9 for x in gn for y in rn):
                # valor da alternativa correta não aparece na resolução
                others = [L for L, t in alts.items() if L != g and nums(t) and len(t) < 40 and all(any(abs(x - y) < 1e-9 for y in rn) for x in nums(t))]
                flags.append((q['id'], f'valor da alternativa {g} ({alts[g]}) não aparece na resolução' + (f'; resolução cita valores das alternativas {others}' if others else '')))
json.dump(flags, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(flags), 'sinalizações')
for f in flags: print(' ', f[0], '|', f[1])
