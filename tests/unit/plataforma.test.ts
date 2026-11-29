import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { CATEGORIAS, CURSOS, caminhoCurso, cursoPorSlug, disponivel } from '../../web/src/plataforma/cursos.ts';
import { prefixar } from '../../web/src/plataforma/navegacao.tsx';
import { CONFIG_SEEDF } from '../../web/src/cursos/seedf-pedagogia/config.ts';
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

  it('os cursos do CMT e da SEEDF estão disponíveis e os demais estão em preparação', () => {
    const cmt = cursoPorSlug('cmt-6ano')!;
    expect(disponivel(cmt)).toBe(true);
    expect(caminhoCurso(cmt)).toBe('/cursos/cmt-6ano');
    expect(CURSOS.filter(disponivel).map(c => c.slug)).toEqual(['cmt-6ano', 'seedf-pedagogia']);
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
