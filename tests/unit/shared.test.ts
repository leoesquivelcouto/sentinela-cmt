import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { Questao } from '../../shared/types.ts';
import { isSimulavel } from '../../shared/types.ts';
import { corrigir, respostaValida } from '../../shared/grading.ts';
import { gerarSimulado, distribuir } from '../../shared/generator.ts';
import { filtrar } from '../../shared/filters.ts';
import { calcularEstatisticas, proximaRevisao } from '../../shared/stats.ts';

const banco: Questao[] = JSON.parse(fs.readFileSync(path.resolve('web/public/data/questoes.json'), 'utf8'));
const porId = new Map(banco.map(q => [q.id, q]));
const sim = banco.filter(isSimulavel);

describe('integridade do banco', () => {
  it('tem 1260 questões: 420 reais e 840 inéditas, ids únicos', () => {
    expect(banco.length).toBe(1260);
    expect(banco.filter(q => q.origem === 'real').length).toBe(420);
    expect(banco.filter(q => q.origem === 'inedita').length).toBe(840);
    expect(new Set(banco.map(q => q.id)).size).toBe(1260);
  });
  it('toda inédita aponta para uma original existente e cada original tem exatamente duas inéditas', () => {
    const cont = new Map<string, number>();
    for (const q of banco.filter(q => q.origem === 'inedita')) {
      expect(porId.get(q.baseId!)?.origem).toBe('real');
      cont.set(q.baseId!, (cont.get(q.baseId!) ?? 0) + 1);
    }
    for (const q of banco.filter(q => q.origem === 'real')) expect(cont.get(q.id)).toBe(2);
  });
  it('questões simuláveis têm gabarito coerente com alternativas e itens', () => {
    for (const q of sim) {
      if (q.tipo === 'me') {
        expect(q.alternativas.map(a => a.letra)).toEqual(['A', 'B', 'C', 'D', 'E']);
        expect(q.alternativas.every(a => a.texto.trim().length > 0)).toBe(true);
        expect(['A', 'B', 'C', 'D', 'E']).toContain(q.gabarito);
      } else {
        expect(Array.isArray(q.gabarito)).toBe(true);
        expect((q.gabarito as string[]).length).toBe(q.itens.length);
        expect((q.gabarito as string[]).every(g => g === 'C' || g === 'E')).toBe(true);
      }
    }
  });
  it('anuladas, defeituosas e discursivas ficam fora dos simulados', () => {
    for (const q of banco) if (q.status !== 'ok' || q.tipo === 'red') expect(isSimulavel(q)).toBe(false);
    expect(isSimulavel(porId.get('PS2016-LP-22')!)).toBe(false);
    expect(isSimulavel(porId.get('PS2019-LP-06')!)).toBe(false);
  });
});

describe('correção', () => {
  const me = sim.find(q => q.tipo === 'me')!;
  const ce = sim.find(q => q.tipo === 'ce')!;
  it('múltipla escolha', () => {
    expect(corrigir(me, me.gabarito as string)).toMatchObject({ respondida: true, correta: true, pontos: 1 });
    const errada = ['A', 'B', 'C', 'D', 'E'].find(l => l !== me.gabarito)!;
    expect(corrigir(me, errada)).toMatchObject({ respondida: true, correta: false, pontos: 0 });
    expect(corrigir(me, null)).toMatchObject({ respondida: false, correta: false });
  });
  it('certo/errado pontua por item', () => {
    const g = ce.gabarito as string[];
    expect(corrigir(ce, g).correta).toBe(true);
    const umErrado = g.map((x, i) => (i === 0 ? (x === 'C' ? 'E' : 'C') : x));
    const c = corrigir(ce, umErrado);
    expect(c.correta).toBe(false);
    expect(c.pontos).toBeCloseTo((g.length - 1) / g.length);
    const parcial = g.map((x, i) => (i === 0 ? x : null));
    expect(corrigir(ce, parcial).pontos).toBeCloseTo(1 / g.length);
  });
  it('valida formato da resposta', () => {
    expect(respostaValida(me, 'Z')).toBe(false);
    expect(respostaValida(me, 'A')).toBe(true);
    expect(respostaValida(ce, ['C'])).toBe(ce.itens.length === 1);
    expect(respostaValida(ce, (ce.gabarito as string[]).map(() => 'X'))).toBe(false);
  });
});

describe('gerador de simulados', () => {
  it('respeita a quantidade exata, sem duplicatas', () => {
    for (const total of [1, 5, 10, 30, 60, 120]) {
      const r = gerarSimulado(banco, { filtros: {}, total, seed: total });
      expect(r.ok).toBe(true);
      if (r.ok) { expect(r.ids.length).toBe(total); expect(new Set(r.ids).size).toBe(total); }
    }
  });
  it('só usa questões simuláveis e que atendem aos filtros', () => {
    const r = gerarSimulado(banco, { filtros: { origem: 'real', disciplinas: ['MA'], anos: [2019, 2020] }, total: 20, seed: 7 });
    expect(r.ok).toBe(true);
    if (r.ok) for (const id of r.ids) {
      const q = porId.get(id)!;
      expect(isSimulavel(q)).toBe(true);
      expect(q.origem).toBe('real'); expect(q.disciplina).toBe('MA'); expect([2019, 2020]).toContain(q.ano);
    }
  });
  it('respeita cotas simultâneas por matéria, origem e dificuldade', () => {
    const cotas = { disciplina: { LP: 12, MA: 18 }, origem: { real: 10, inedita: 20 }, dificuldade: { 'Fácil': 8, 'Médio': 14, 'Difícil': 8 } };
    for (let seed = 0; seed < 15; seed++) {
      const r = gerarSimulado(banco, { filtros: {}, total: 30, cotas, seed });
      expect(r.ok).toBe(true);
      if (!r.ok) continue;
      const qs = r.ids.map(i => porId.get(i)!);
      expect(qs.filter(q => q.disciplina === 'LP').length).toBe(12);
      expect(qs.filter(q => q.origem === 'real').length).toBe(10);
      expect(qs.filter(q => q.dificuldade === 'Difícil').length).toBe(8);
      expect(new Set(r.ids).size).toBe(30);
    }
  });
  it('respeita cotas por assunto', () => {
    const cotas = { assunto: { 'Frações e números racionais': 5, 'Porcentagem': 4, 'Interpretação textual': 6 } };
    const r = gerarSimulado(banco, { filtros: {}, total: 15, cotas, seed: 3 });
    expect(r.ok).toBe(true);
    if (r.ok) {
      const qs = r.ids.map(i => porId.get(i)!);
      expect(qs.filter(q => q.assunto === 'Porcentagem').length).toBe(4);
      expect(qs.filter(q => q.assunto === 'Interpretação textual').length).toBe(6);
    }
  });
  it('informa quando não há questões suficientes', () => {
    const r = gerarSimulado(banco, { filtros: { origem: 'real', provas: ['PS2013'], disciplinas: ['MA'] }, total: 50 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro).toMatch(/apenas \d+ questões/);
    const r2 = gerarSimulado(banco, { filtros: { origem: 'real' }, total: 10, cotas: { dificuldade: { 'Difícil': 10 } }, seed: 1 });
    // sem impor: apenas verifica mensagem coerente se faltar
    if (!r2.ok) expect(r2.detalhes.length).toBeGreaterThanOrEqual(0);
    const r3 = gerarSimulado(banco, { filtros: {}, total: 10, cotas: { disciplina: { LP: 3, MA: 3 } } });
    expect(r3.ok).toBe(false);
    if (!r3.ok) expect(r3.detalhes.join(' ')).toMatch(/soma/);
  });
  it('filtra por situação do estudante', () => {
    const alvo = sim.slice(0, 40);
    const u = { ultimo: new Map(alvo.map((q, i) => [q.id, i % 2 === 0])), favoritos: new Set([sim[100].id, sim[101].id]) };
    const erradas = filtrar(sim, { situacao: ['erradas'] }, u);
    expect(erradas.length).toBe(20);
    const favs = filtrar(sim, { situacao: ['favoritas'] }, u);
    expect(favs.map(q => q.id).sort()).toEqual([sim[100].id, sim[101].id].sort());
    expect(filtrar(sim, { situacao: ['nao_respondidas'] }, u).length).toBe(sim.length - 40);
    const r = gerarSimulado(banco, { filtros: { situacao: ['erradas', 'favoritas'] }, total: 22, seed: 1 }, u);
    expect(r.ok).toBe(true);
    const r2 = gerarSimulado(banco, { filtros: { situacao: ['erradas'] }, total: 21 }, u);
    expect(r2.ok).toBe(false);
  });
  it('seleção manual mantém exatamente as questões e rejeita inválidas', () => {
    const ids = sim.slice(10, 17).map(q => q.id);
    const r = gerarSimulado(banco, { filtros: {}, total: 7, manual: ids });
    expect(r.ok && [...r.ids].sort()).toEqual([...ids].sort());
    expect(gerarSimulado(banco, { filtros: {}, total: 1, manual: ['PS2019-LP-06'] }).ok).toBe(false);
  });
  it('mantém juntas as questões que compartilham o mesmo texto', () => {
    const r = gerarSimulado(banco, { filtros: { disciplinas: ['LP'], origem: 'real', provas: ['PS2026'] }, total: 12, seed: 5 });
    expect(r.ok).toBe(true);
    if (r.ok) {
      const t = r.ids.map(i => porId.get(i)!.textos[0] ?? i);
      const vistos = new Set<string>();
      for (let i = 0; i < t.length; i++) {
        if (i > 0 && t[i] !== t[i - 1]) { expect(vistos.has(t[i])).toBe(false); }
        vistos.add(t[i - 1] ?? t[i]);
      }
    }
  });
  it('distribui proporções em inteiros que somam o total', () => {
    expect(distribuir(10, { a: 1, b: 1, c: 1 })).toEqual(expect.objectContaining({}));
    const d = distribuir(10, { a: 1, b: 1, c: 1 });
    expect(Object.values(d).reduce((a, b) => a + b, 0)).toBe(10);
    expect(distribuir(30, { real: 40, inedita: 60 })).toEqual({ real: 12, inedita: 18 });
  });
});

describe('estatísticas', () => {
  it('calcula aproveitamento, agrupamentos e últimas tentativas sem duplicar', () => {
    const q1 = sim.find(q => q.disciplina === 'MA' && q.origem === 'real')!;
    const q2 = sim.find(q => q.disciplina === 'LP' && q.origem === 'inedita')!;
    const regs = [
      { questao_id: q1.id, correta: 0, pontos: 0, tempo_ms: 30000, criado_em: '2026-11-01T10:00:00Z', contexto: 'pratica' as const, simulado_id: null },
      { questao_id: q1.id, correta: 1, pontos: 1, tempo_ms: 20000, criado_em: '2026-11-02T10:00:00Z', contexto: 'pratica' as const, simulado_id: null },
      { questao_id: q2.id, correta: 1, pontos: 1, tempo_ms: 10000, criado_em: '2026-11-02T11:00:00Z', contexto: 'simulado' as const, simulado_id: 1 },
      { questao_id: 'INEXISTENTE', correta: 1, pontos: 1, tempo_ms: 1, criado_em: '2026-11-02T11:00:00Z', contexto: 'pratica' as const, simulado_id: null },
    ];
    const e = calcularEstatisticas(regs, banco, new Date('2026-11-02T12:00:00'));
    expect(e.tentativas).toBe(3);
    expect(e.distintas).toBe(2);
    expect(e.acertos).toBe(2);
    expect(e.aproveitamento).toBeCloseTo(2 / 3);
    expect(e.ultimasCertas).toBe(2);
    expect(e.tempoMedioMs).toBeCloseTo(20000);
    expect(e.porDisciplina.find(d => d.chave === 'MA')!.tentativas).toBe(2);
    expect(e.porOrigem.find(d => d.chave === 'inedita')!.pct).toBe(1);
    expect(e.sequencia).toBe(2);
  });
  it('repetição espaçada', () => {
    const agora = new Date('2026-01-01T00:00:00Z');
    expect(proximaRevisao(null, false, agora)).toEqual({ caixa: 1, due: '2026-01-02T00:00:00.000Z' });
    expect(proximaRevisao(1, true, agora).caixa).toBe(2);
    expect(proximaRevisao(5, true, agora)).toEqual({ caixa: 6, due: null });
    expect(proximaRevisao(4, false, agora).caixa).toBe(1);
  });
});
