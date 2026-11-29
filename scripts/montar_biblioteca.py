# -*- coding: utf-8 -*-
"""Monta a biblioteca de arquivos da plataforma a partir das pastas do projeto.
Uso: python scripts/montar_biblioteca.py   (executar depois de `node scripts/gerar-pdfs.ts`)
Copia provas, gabaritos e materiais; gera 'prova + gabarito' em um só PDF; escreve server/arquivos/biblioteca.json.
"""
import os, sys, re, json, shutil, glob, hashlib
import pymupdf

AQUI = os.path.dirname(os.path.abspath(__file__))
PLAT = os.path.dirname(AQUI)
PROJ = os.path.dirname(PLAT)
OUT = os.path.join(PLAT, 'web', 'public', 'arquivos')
L = lambda p: p if p.startswith('\\\\?\\') or os.name != 'nt' else '\\\\?\\' + os.path.abspath(p)

itens = []

def add(src, rel, **meta):
    dst = os.path.join(OUT, rel)
    os.makedirs(L(os.path.dirname(dst)), exist_ok=True)
    if os.path.abspath(src) != os.path.abspath(dst):
        shutil.copyfile(L(src), L(dst))
    ext = rel.rsplit('.', 1)[-1].lower()
    paginas = None
    if ext == 'pdf':
        with pymupdf.open(L(dst)) as d: paginas = d.page_count
    item = {
        'id': hashlib.sha1(rel.encode()).hexdigest()[:10], 'url': '/arquivos/' + rel.replace(os.sep, '/'),
        'formato': ext.upper(), 'tamanho': os.path.getsize(L(dst)), 'paginas': paginas,
        'visualizavel': ext in ('pdf', 'md', 'csv'),
    }
    item.update(meta)
    itens.append(item)
    return dst

def ano_de(nome):
    m = re.search(r'PS(\d{4})', nome)
    return int(m.group(1)) if m else None

# ---------------------------------------------------------------- provas originais
provas = {}
for p in sorted(glob.glob(L(os.path.join(PROJ, '02_PROVAS', '*', '*.pdf')))):
    nome = os.path.basename(p); ano = ano_de(nome)
    caderno = 'caderno' in nome
    disc = 'Matemática' if 'Matematica' in nome else 'Português' if 'Portugues' in nome else 'Português e Matemática'
    titulo = f'Prova {ano} – {"caderno de " + disc if caderno else "Exame Intelectual do 6º ano"}'
    dst = add(p, f'provas/{nome}', categoria='provas_originais', ano=ano, disciplina=disc, titulo=titulo,
              descricao=('Caderno separado (mesmas questões da prova completa).' if caderno else f'Prova original do processo seletivo {ano} (ingresso {ano + 1}).'),
              grupo=f'prova-{ano}', variante='sem_gabarito')
    if not caderno: provas[ano] = dst

# ---------------------------------------------------------------- gabaritos oficiais
gab_def = {}
for p in sorted(glob.glob(L(os.path.join(PROJ, '03_GABARITOS', '*', '*.pdf')))):
    nome = os.path.basename(p); ano = ano_de(nome)
    tipo = 'definitivo' if 'definitivo' in nome else 'preliminar' if ('preliminar' in nome or 'provisorio' in nome) else 'oficial'
    extra = ' (inclui 1ª série do Ensino Médio)' if '1serie' in nome else ''
    dst = add(p, f'gabaritos/{nome}', categoria='gabaritos_oficiais', ano=ano, disciplina='Português e Matemática',
              titulo=f'Gabarito {tipo} {ano}{extra}', descricao=f'Gabarito {tipo} publicado pelo Colégio Militar Tiradentes.', grupo=f'prova-{ano}')
    if tipo == 'definitivo': gab_def[ano] = dst

# ---------------------------------------------------------------- PDFs gerados (gabaritos transcritos/propostos e simulados)
ger = json.load(open(L(os.path.join(OUT, 'gerados', 'gerados.json')), encoding='utf-8'))
gab_ger = {}
for g in ger:
    src = os.path.join(OUT, g['arquivo'])
    meta = {k: v for k, v in g.items() if k != 'arquivo'}
    if g['categoria'] in ('gabaritos_transcritos', 'gabaritos_propostos'):
        meta.update(disciplina='Português e Matemática', grupo=f"prova-{g['ano']}",
                    descricao=('Transcrição do gabarito oficial, questão a questão, como usada na plataforma.' if g['categoria'] == 'gabaritos_transcritos'
                               else 'A banca não publicou gabarito desta prova. Respostas resolvidas pelo organizador.'))
        gab_ger[g['ano']] = src
    else:
        v = g.get('variante')
        meta.update(disciplina='Português e Matemática', ano=None, grupo=f"simulado-{g['simulado']}",
                    titulo={'prova': f"Simulado {g['simulado']} – prova", 'gabarito': f"Simulado {g['simulado']} – gabarito comentado", 'completo': f"Simulado {g['simulado']} – prova com respostas e resoluções"}[v],
                    descricao='30 questões inéditas (15 de Português e 15 de Matemática) no formato do exame. As questões não se repetem entre os simulados.')
    add(src, g['arquivo'], **meta)

# ---------------------------------------------------------------- prova + gabarito em um só arquivo
for ano, prova in sorted(provas.items()):
    gab = gab_def.get(ano) or gab_ger.get(ano)
    if not gab: continue
    rel = f'provas_com_gabarito/Prova_{ano}_com_gabarito.pdf'
    dst = os.path.join(OUT, rel); os.makedirs(L(os.path.dirname(dst)), exist_ok=True)
    out = pymupdf.open()
    with pymupdf.open(L(prova)) as a: out.insert_pdf(a)
    with pymupdf.open(L(gab)) as b: out.insert_pdf(b)
    out.save(L(dst), garbage=3, deflate=True); out.close()
    add(dst, rel, categoria='provas_originais', ano=ano, disciplina='Português e Matemática', grupo=f'prova-{ano}', variante='com_gabarito',
        titulo=f'Prova {ano} + gabarito', descricao=('Prova original seguida do gabarito definitivo oficial.' if ano in gab_def else 'Prova original seguida do gabarito proposto pelo organizador (não há gabarito oficial publicado).'))

# ---------------------------------------------------------------- bancos de questões e materiais complementares
B = lambda *p: os.path.join(PROJ, *p)
add(B('09_BANCO_DE_QUESTOES', 'Banco_de_Questoes_CMT_6ano.docx'), 'bancos/Banco_de_Questoes_CMT_6ano.docx', categoria='bancos', ano=None, disciplina='Português e Matemática',
    titulo='Banco de questões completo (DOCX)', descricao='1.260 questões: 420 originais de 2013 a 2026 e 840 inéditas, com gabarito comentado.')
add(os.path.join(PLAT, 'web', 'public', 'data', 'questoes.json'), 'bancos/questoes_plataforma.json', categoria='bancos', ano=None, disciplina='Português e Matemática',
    titulo='Banco de questões estruturado (JSON)', descricao='Mesmo conteúdo usado pela plataforma: enunciados, alternativas, gabaritos, classificação e origem.')
for f in ('questoes_catalogo_6ano_2019_2026.csv', 'gabaritos_definitivos_6ano.json', 'modelo_banco_de_dados.sql'):
    if os.path.exists(L(B('08_BASE_DE_DADOS', f))):
        add(B('08_BASE_DE_DADOS', f), f'bancos/{f}', categoria='bancos', ano=None, disciplina='Português e Matemática',
            titulo={'questoes_catalogo_6ano_2019_2026.csv': 'Catálogo das questões 2019–2026 (CSV)', 'gabaritos_definitivos_6ano.json': 'Gabaritos definitivos 2019–2026 (JSON)', 'modelo_banco_de_dados.sql': 'Modelo de banco de dados (SQL)'}[f],
            descricao='Base de dados da fase de pesquisa.')
for p in sorted(glob.glob(L(B('01_EDITAIS', '*.pdf')))):
    nome = os.path.basename(p)
    if 'copia_acervo' in nome: continue
    ano = ano_de(nome) or (int(re.search(r'(\d{4})', nome).group(1)) if re.search(r'(\d{4})', nome) else None)
    add(p, f'complementares/editais/{nome}', categoria='complementares', ano=ano, disciplina='Geral',
        titulo=nome.replace('_', ' ').replace('.pdf', ''), descricao='Edital ou informativo do processo seletivo.')
for p, t, d in [(B('04_CONTEUDOS_PROGRAMATICOS', 'conteudo_programatico_6ano.md'), 'Conteúdo programático do 6º ano', 'Conteúdos cobrados no exame, segundo os editais.'),
                (B('07_RELATORIOS', 'RELATORIO_FASE1.md'), 'Relatório de pesquisa (fase 1)', 'Pesquisa sobre o processo seletivo, estatísticas e projeção.')]:
    if os.path.exists(L(p)):
        add(p, 'complementares/' + os.path.basename(p), categoria='complementares', ano=None, disciplina='Geral', titulo=t, descricao=d)
for p in sorted(glob.glob(L(B('06_ESTATISTICAS', '*.csv')))):
    nome = os.path.basename(p)
    add(p, f'complementares/estatisticas/{nome}', categoria='complementares', ano=None, disciplina='Geral',
        titulo='Estatística: ' + nome.replace('_', ' ').replace('.csv', ''), descricao='Tabela da análise estatística das provas.')
aud = os.path.join(PLAT, 'docs', 'AUDITORIA.md')
if os.path.exists(L(aud)):
    add(aud, 'complementares/AUDITORIA.md', categoria='complementares', ano=None, disciplina='Geral', titulo='Relatório de auditoria do banco', descricao='Verificações feitas e inconsistências registradas.')

CAT = {
    'provas_originais': 'Provas originais', 'gabaritos_oficiais': 'Gabaritos oficiais', 'gabaritos_transcritos': 'Gabaritos transcritos',
    'gabaritos_propostos': 'Gabaritos propostos', 'simulados': 'Provas simuladas', 'gabaritos_simulados': 'Gabaritos dos simulados',
    'bancos': 'Bancos de questões', 'complementares': 'Materiais complementares',
}
json.dump({'categorias': CAT, 'arquivos': itens}, open(L(os.path.join(OUT, 'biblioteca.json')), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(itens), 'arquivos;', {c: sum(1 for i in itens if i['categoria'] == c) for c in CAT})
