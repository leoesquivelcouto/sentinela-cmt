import json, glob, os, sys, collections, re
sys.stdout.reconfigure(encoding='utf-8')
SP = os.path.dirname(os.path.abspath(__file__))
seg = json.load(open(os.path.join(SP, 'seg', 'segmentos.json'), encoding='utf-8'))

def originals(tag):
    out = []
    for s in seg[tag]:
        if s['type'] == 'questao':
            out.append(s['id'])
        elif s['type'] == 'redacao' and len(s['text']) > 60:
            out.append(s['id'])
    return out

def load(tag):
    orig, novas, textos, notas = {}, [], {}, {}
    for p in sorted(glob.glob(os.path.join(SP, 'data', tag + '*.json'))):
        d = json.load(open(p, encoding='utf-8'))
        orig.update(d.get('orig', {}))
        novas += d.get('novas', [])
        notas.update(d.get('notas', {}))
        for t in d.get('textos_novos', []):
            textos[t['id']] = t
    return orig, novas, textos, notas

if __name__ == '__main__':
    tags = sys.argv[1:] or sorted(seg)
    tot_o = tot_n = 0
    for tag in tags:
        ids = originals(tag)
        orig, novas, textos, notas = load(tag)
        errs = []
        cnt = collections.Counter(n['b'] for n in novas)
        for i in ids:
            if cnt.get(i, 0) != 2: errs.append(f'{i}: {cnt.get(i, 0)} novas')
        for i in cnt:
            if i not in ids: errs.append(f'base inexistente {i}')
        for n in novas:
            if n.get('t') and n['t'] not in textos: errs.append(f"{n['b']}: texto {n['t']} ausente")
            if n['f'] == 'ce':
                if len(n['i']) != len(n['g'].split(',')) or any(x not in 'CE' for x in n['g'].split(',')): errs.append(f"{n['b']}: ce inconsistente")
            elif n['f'] == 'me':
                if len(n['a']) != 5 or n['g'] not in 'ABCDE' or len(n['g']) != 1: errs.append(f"{n['b']}: me inconsistente")
                if len(set(n['a'])) != 5: errs.append(f"{n['b']}: alternativas repetidas")
            elif n['f'] == 'red':
                pass
            else:
                errs.append(f"{n['b']}: formato {n['f']}")
            if re.search(r'(?i)revis|ver corre|recalcul|\?\s*$', n.get('r', '')): errs.append(f"{n['b']}: resolução com rascunho: {n['r'][:60]}")
        miss_meta = [i for i in ids if i not in orig and not i.endswith('RED')]
        print(f'{tag}: originais={len(ids)} novas={len(novas)} sem_meta={len(miss_meta)} erros={len(errs)}')
        for e in errs[:15]: print('   ', e)
        if miss_meta and orig: print('    sem meta:', miss_meta[:8])
        tot_o += len(ids); tot_n += len(novas)
    print('TOTAL originais', tot_o, 'novas', tot_n)
