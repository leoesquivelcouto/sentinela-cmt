import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { CATEGORIAS, CURSOS, caminhoCurso, cursoPorSlug, disponivel } from '../../web/src/plataforma/cursos.ts';
import { prefixar } from '../../web/src/plataforma/navegacao.tsx';
import { CONFIG_SEEDF } from '../../web/src/cursos/seedf-pedagogia/config.ts';
import { CONFIG_PRF, FUNCAB } from '../../web/src/cursos/prf-agente-administrativo/config.ts';
import { DISCIPLINAS, type Questao, type Texto } from '../../shared/types.ts';
import { gerarSimulado } from '../../shared/generator.ts';

describe('catálogo de cursos', () => {
  it('slugs são únicos e válidos para endereço', () => {
    const slugs = CURSOS.map(c => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('todo curso pertence a uma categoria existente e toda categoria tem curso', () => {
    const ids = new Set(CATEGORIAS.map(c => c.id));
    for (const c of CURSOS) expect(ids.has(c.categoria), c.slug).toBe(true);
    for (const cat of CATEGORIAS) expect(CURSOS.some(c => c.categoria === cat.id), cat.id).toBe(true);
  });

  it('identidade visual e textos obrigatórios estão preenchidos', () => {
    for (const c of CURSOS) {
      expect(c.matiz, c.slug).toBeGreaterThanOrEqual(0);
      expect(c.matiz, c.slug).toBeLessThanOrEqual(360);
      expect(c.titulo.trim().length, c.slug).toBeGreaterThan(2);
      expect(c.descricao.trim().length, c.slug).toBeGreaterThan(10);
      expect(c.icone, c.slug).toBeTruthy();
    }
  });

  it('os cursos do CMT, da SEEDF e da PRF estão disponíveis e os demais estão em preparação', () => {
    const cmt = cursoPorSlug('cmt-6ano')!;
    expect(disponivel(cmt)).toBe(true);
    expect(caminhoCurso(cmt)).toBe('/cursos/cmt-6ano');
    expect(CURSOS.filter(disponivel).map(c => c.slug)).toEqual(['cmt-6ano', 'prf-agente-administrativo', 'seedf-pedagogia']);
  });
});

// ------------------------------------------------------------------ curso SEEDF: integridade do banco
const PASTA = 'web/public/cursos/seedf-pedagogia';
const qs: Questao[] = JSON.parse(readFileSync(`${PASTA}/data/questoes.json`, 'utf8'));
const ts: Record<string, Texto> = JSON.parse(readFileSync(`${PASTA}/data/textos.json`, 'utf8'));

describe('banco do curso SEEDF', () => {
  const reais = qs.filter(q => q.origem === 'real');
  const ineditas = qs.filter(q => q.origem === 'inedita');

  it('tem 660 itens oficiais e duas inéditas por item, uma certa e uma errada', () => {
    expect(reais.length).toBe(660);
    expect(ineditas.length).toBe(1320);
    for (const r of reais) {
      const filhas = ineditas.filter(i => i.baseId === r.id);
      expect(filhas.map(f => f.id).sort(), r.id).toEqual([`${r.id}-N1`, `${r.id}-N2`]);
      expect(filhas.map(f => (f.gabarito as string[])[0]).sort(), r.id).toEqual(['C', 'E']);
      for (const f of filhas) { expect(f.subassunto).toBe(r.subassunto); expect(f.textos).toEqual(r.textos); expect(f.enunciado).toBe(r.enunciado); }
    }
  });

  it('cada item é de certo ou errado, com gabarito oficial válido ou anulado', () => {
    for (const q of qs) {
      expect(q.tipo, q.id).toBe('ce');
      expect(q.itens.length, q.id).toBe(1);
      expect(q.id.length, q.id).toBeLessThanOrEqual(40);
      if (q.status === 'anulada') expect(q.gabarito, q.id).toBeNull();
      else expect(['C', 'E']).toContain((q.gabarito as string[])[0]);
      expect(DISCIPLINAS[q.disciplina], q.id).toBeTruthy();
      expect(CONFIG_SEEDF.areas!.map(a => a.id), q.id).toContain(q.subassunto);
      expect((q.resolucao ?? '').length, q.id).toBeGreaterThan(14);
    }
    expect(reais.filter(q => q.status === 'anulada').length).toBe(16);
  });

  it('textos citados existem e as referências a linhas cabem no texto numerado', () => {
    for (const q of qs) {
      for (const t of q.textos) expect(ts[t], `${q.id} → ${t}`).toBeTruthy();
      const refs = [...(q.enunciado + ' ' + q.itens[0].texto).matchAll(/\(linhas? ([\d ,ea]+)\)/g)].flatMap(m => m[1].match(/\d+/g)!.map(Number));
      if (!refs.length || !q.textos.length) continue;
      const linhas = Math.max(...q.textos.map(t => ts[t].conteudo.split('\n').length));
      for (const n of refs) expect(n, q.id).toBeLessThanOrEqual(linhas);
    }
  });

  it('figuras apontam para arquivos publicados', () => {
    const figs = [...qs.flatMap(q => q.figuras), ...Object.values(ts).flatMap(t => t.figuras)];
    expect(figs.length).toBeGreaterThan(0);
    for (const f of figs) expect(existsSync(`web/public/${f.src}`), f.src).toBe(true);
  });

  it('gera o simulado no formato oficial (40 + 30 + 50) na ordem das áreas', () => {
    const cfg = CONFIG_SEEDF.modelos[0].cfg as any;
    const r = gerarSimulado(qs, { filtros: { origem: 'real' }, total: 120, cotas: { area: cfg.porArea }, ordem: 'agrupada', prioridade: CONFIG_SEEDF.prioridade, seed: 7 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const sel = r.ids.map(i => qs.find(q => q.id === i)!);
    expect(sel.filter(q => q.subassunto === 'Conhecimentos básicos').length).toBe(40);
    expect(sel.filter(q => q.subassunto === 'Conhecimentos complementares').length).toBe(30);
    expect(sel.filter(q => q.subassunto === 'Conhecimentos específicos').length).toBe(50);
    const ordem = sel.map(q => CONFIG_SEEDF.areas!.findIndex(a => a.id === q.subassunto));
    expect(ordem).toEqual([...ordem].sort((a, b) => a - b));
  });
});

// ------------------------------------------------------------------ curso PRF: integridade do banco
const PASTA_PRF = 'web/public/cursos/prf-agente-administrativo';
const qp: Questao[] = JSON.parse(readFileSync(`${PASTA_PRF}/data/questoes.json`, 'utf8'));
const tp: Record<string, Texto> = JSON.parse(readFileSync(`${PASTA_PRF}/data/textos.json`, 'utf8'));

describe('banco do curso PRF · Agente Administrativo', () => {
  const reais = qp.filter(q => q.origem === 'real');
  const ineditas = qp.filter(q => q.origem === 'inedita');

  it('tem 240 questões oficiais (120 Cespe + 2 × 60 Funcab) e duas inéditas para cada uma', () => {
    expect(reais.length).toBe(240);
    expect(reais.filter(q => q.tipo === 'ce').length).toBe(120);
    expect(reais.filter(q => q.tipo === 'me').length).toBe(120);
    expect(ineditas.length).toBe(480);
    for (const r of reais) {
      const filhas = ineditas.filter(i => i.baseId === r.id);
      expect(filhas.map(f => f.id).sort(), r.id).toEqual([`${r.id}-N1`, `${r.id}-N2`]);
      for (const f of filhas) { expect(f.tipo, f.id).toBe(r.tipo); expect(f.disciplina, f.id).toBe(r.disciplina); expect(f.subassunto, f.id).toBe(r.subassunto); }
      if (r.tipo === 'ce') expect(filhas.map(f => (f.gabarito as string[])[0]).sort(), r.id).toEqual(['C', 'E']);
    }
  });

  it('múltipla escolha tem cinco alternativas A–E e gabarito entre elas; certo ou errado tem um item', () => {
    for (const q of qp) {
      expect(DISCIPLINAS[q.disciplina], q.id).toBeTruthy();
      expect(CONFIG_PRF.disciplinas.map(d => d.id), q.id).toContain(q.disciplina);
      expect(CONFIG_PRF.areas!.map(a => a.id), q.id).toContain(q.subassunto);
      expect((q.resolucao ?? '').length, q.id).toBeGreaterThan(14);
      if (q.tipo === 'me') {
        expect(q.alternativas.map(a => a.letra), q.id).toEqual(['A', 'B', 'C', 'D', 'E']);
        for (const a of q.alternativas) expect(a.texto.trim().length, `${q.id} ${a.letra}`).toBeGreaterThan(0);
        expect(['A', 'B', 'C', 'D', 'E'], q.id).toContain(q.gabarito);
      } else {
        expect(q.tipo, q.id).toBe('ce');
        expect(q.itens.length, q.id).toBe(1);
        if (q.status === 'anulada') expect(q.gabarito, q.id).toBeNull();
        else expect(['C', 'E']).toContain((q.gabarito as string[])[0]);
      }
    }
    expect(reais.filter(q => q.status === 'anulada').map(q => q.id)).toEqual(['PRF12C-057']);
  });

  it('a prova da Funcab tem a composição do edital em cada aplicação', () => {
    for (const prefixo of ['PRF14A-', 'PRF14B-']) {
      const prova = reais.filter(q => q.id.startsWith(prefixo));
      expect(prova.length, prefixo).toBe(60);
      for (const [d, n] of Object.entries(FUNCAB.questoes)) expect(prova.filter(q => q.disciplina === d).length, `${prefixo}${d}`).toBe(n);
    }
    const total = Object.entries(FUNCAB.questoes).reduce((s, [d, n]) => s + n * FUNCAB.pesos[d], 0);
    expect(total).toBe(CONFIG_PRF.pesos!.totalOficial);
  });

  it('textos e figuras citados existem e as referências a linhas cabem no texto', () => {
    for (const q of qp) {
      for (const t of q.textos) expect(tp[t], `${q.id} → ${t}`).toBeTruthy();
      const corpo = q.enunciado + ' ' + q.itens.map(i => i.texto).join(' ');
      const refs = [...corpo.matchAll(/\(linhas? ([\d ,ea]+)\)/g)].flatMap(m => m[1].match(/\d+/g)!.map(Number));
      if (!refs.length || !q.textos.length) continue;
      const linhas = Math.max(...q.textos.map(t => tp[t].conteudo.split('\n').length));
      for (const n of refs) expect(n, q.id).toBeLessThanOrEqual(linhas);
    }
    const figs = [...qp.flatMap(q => q.figuras), ...Object.values(tp).flatMap(t => t.figuras)];
    expect(figs.length).toBeGreaterThan(0);
    for (const f of figs) expect(existsSync(`web/public/${f.src}`), f.src).toBe(true);
  });

  it('gera os simulados nos formatos Funcab (60 de múltipla escolha) e Cespe (50 + 70 de certo ou errado)', () => {
    const funcab = CONFIG_PRF.modelos[0].cfg as any;
    const r1 = gerarSimulado(qp, { filtros: { origem: 'real', tipos: ['me'], disciplinas: Object.keys(funcab.porMateria) }, total: 60, cotas: { disciplina: funcab.porMateria }, ordem: 'agrupada', prioridade: CONFIG_PRF.prioridade, seed: 3 });
    expect(r1.ok).toBe(true);
    if (r1.ok) {
      const sel = r1.ids.map(i => qp.find(q => q.id === i)!);
      expect(sel.every(q => q.tipo === 'me')).toBe(true);
      expect(sel.filter(q => q.disciplina === 'LP').length).toBe(12);
    }
    const cespe = CONFIG_PRF.modelos[2].cfg as any;
    const r2 = gerarSimulado(qp, { filtros: { origem: 'todas', tipos: ['ce'] }, total: 120, cotas: { area: cespe.porArea }, ordem: 'agrupada', prioridade: CONFIG_PRF.prioridade, seed: 5 });
    expect(r2.ok).toBe(true);
    if (r2.ok) {
      const sel = r2.ids.map(i => qp.find(q => q.id === i)!);
      expect(sel.every(q => q.tipo === 'ce')).toBe(true);
      expect(sel.filter(q => q.subassunto === 'Conhecimentos básicos').length).toBe(50);
      expect(sel.filter(q => q.subassunto === 'Conhecimentos específicos').length).toBe(70);
    }
  });
});

describe('navegação com escopo de curso', () => {
  const base = '/cursos/cmt-6ano';
  it('acrescenta a base a caminhos absolutos do curso', () => {
    expect(prefixar(base, '/')).toBe(base);
    expect(prefixar(base, '/questoes')).toBe(`${base}/questoes`);
    expect(prefixar(base, '/questoes?f=abc')).toBe(`${base}/questoes?f=abc`);
    expect(prefixar(base, { pathname: '/simulados/novo', search: '?manual=1' })).toEqual({ pathname: `${base}/simulados/novo`, search: '?manual=1' });
  });
  it('não mexe em caminhos relativos, externos ou sem base', () => {
    expect(prefixar(base, 'questoes')).toBe('questoes');
    expect(prefixar(base, '//exemplo.com/x')).toBe('//exemplo.com/x');
    expect(prefixar('', '/questoes')).toBe('/questoes');
  });
});
