import re, json, sys, os

BREAK = re.compile(r'^\s*(?:[A-E]\s*\(\s*\)|[a-e]\)\s*\(|[A-E]\)\s*\(|[A-E]\.\s*\(|[A-E]\)\s|[A-E]\.\s|\(\s*\)\s|\d{2}\s*-\s*[A-E]\b|\d\.\s|[IVX]{1,4}\s*[\.\-–)]|[IVX]{1,4}\s*$|\d{1,2}\s*[\.\)]\s|QUEST|➢|||•|Questão|Vocabulário|Disponível|Fonte|Texto|TEXTO|Leia|LEIA|[a-e]\)\s)')

def clean(text):
    lines = [l.rstrip() for l in text.replace('', '').replace('', '•').split('\n')]
    out = []
    for l in lines:
        s = l.strip()
        if not s:
            continue
        if re.fullmatch(r'\d{1,2}', s):  # numeração de linhas
            continue
        if out and not BREAK.match(s) and not re.search(r'[\.:!?]$', out[-1]) and not out[-1].endswith('  '):
            out[-1] = out[-1] + ' ' + s
        elif out and not BREAK.match(s) and len(out[-1]) > 60 and s[:1].islower():
            out[-1] = out[-1] + ' ' + s
        else:
            out.append(s)
    txt = '\n'.join(re.sub(r'\s{2,}', ' ', o) for o in out)
    txt = re.sub(r'(\w)- (\w)', r'\1\2', txt)  # hifenização de quebra
    return txt.strip()

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    d = json.load(open(sys.argv[1], encoding='utf-8'))
    tag = sys.argv[2]
    for s in d[tag]:
        print(f"##### {s['id']} [{s['type']}] img={s['has_img']} draw={s['has_draw']} pages={[c['page'] for c in s['crops']]}")
        print(clean(s['text']))
