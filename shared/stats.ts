import type { Questao } from './types.ts';
import { DISCIPLINAS } from './types.ts';

export interface RegistroResposta {
  questao_id: string;
  correta: number;     // 0 | 1
  pontos: number;      // 0..1
  tempo_ms: number | null;
  criado_em: string;   // ISO
  contexto: 'pratica' | 'simulado' | 'revisao';
  simulado_id: number | string | null;
}

export interface Agregado { chave: string; rotulo: string; tentativas: number; pontos: number; pct: number; acertos: number }

function agrupar(rs: RegistroResposta[], qs: Map<string, Questao>, f: (q: Questao) => [string, string]): Agregado[] {
  const m = new Map<string, Agregado>();
  for (const r of rs) {
    const q = qs.get(r.questao_id); if (!q) continue;
    const [chave, rotulo] = f(q);
    const a = m.get(chave) ?? { chave, rotulo, tentativas: 0, pontos: 0, pct: 0, acertos: 0 };
    a.tentativas++; a.pontos += r.pontos; a.acertos += r.correta;
    m.set(chave, a);
  }
  return [...m.values()].map(a => ({ ...a, pct: a.tentativas ? a.pontos / a.tentativas : 0 }));
}

export const PESO_RECENTE_DIAS = 30;

export function calcularEstatisticas(rs: RegistroResposta[], questoes: Questao[], agora = new Date()) {
  const qs = new Map(questoes.map(q => [q.id, q]));
  const validos = rs.filter(r => qs.has(r.questao_id));
  const tentativas = validos.length;
  const pontos = validos.reduce((s, r) => s + r.pontos, 0);
  const acertos = validos.reduce((s, r) => s + r.correta, 0);
  const distintas = new Set(validos.map(r => r.questao_id)).size;
  const tempos = validos.map(r => r.tempo_ms).filter((t): t is number => typeof t === 'number' && t > 0 && t < 60 * 60 * 1000);
  const tempoMedioMs = tempos.length ? tempos.reduce((a, b) => a + b, 0) / tempos.length : null;

  // última tentativa por questão
  const ultimo = new Map<string, RegistroResposta>();
  for (const r of [...validos].sort((a, b) => a.criado_em.localeCompare(b.criado_em))) ultimo.set(r.questao_id, r);
  const ultimasCertas = [...ultimo.values()].filter(r => r.correta === 1).length;

  const porDisciplina = agrupar(validos, qs, q => [q.disciplina, DISCIPLINAS[q.disciplina]]);
  const porAssunto = agrupar(validos, qs, q => [`${q.disciplina}|${q.assunto}`, q.assunto]);
  const porAno = agrupar(validos, qs, q => [String(q.ano), String(q.ano)]).sort((a, b) => a.chave.localeCompare(b.chave));
  const porOrigem = agrupar(validos, qs, q => [q.origem, q.origem === 'real' ? 'Questões reais' : 'Questões inéditas']);
  const porDificuldade = agrupar(validos, qs, q => [q.dificuldade, q.dificuldade]);

  // evolução diária (data local AAAA-MM-DD)
  const dia = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const porDia = new Map<string, { dia: string; tentativas: number; pontos: number }>();
  for (const r of validos) {
    const k = dia(r.criado_em);
    const a = porDia.get(k) ?? { dia: k, tentativas: 0, pontos: 0 };
    a.tentativas++; a.pontos += r.pontos; porDia.set(k, a);
  }
  const evolucao = [...porDia.values()].sort((a, b) => a.dia.localeCompare(b.dia)).map(d => ({ ...d, pct: d.pontos / d.tentativas }));

  // questões que mais erra (≥ 2 erros)
  const erros = new Map<string, number>();
  for (const r of validos) if (!r.correta) erros.set(r.questao_id, (erros.get(r.questao_id) ?? 0) + 1);
  const maisErradas = [...erros.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 15)
    .map(([id, n]) => ({ id, erros: n, tentativas: validos.filter(r => r.questao_id === id).length }));

  const dificuldades = porAssunto.filter(a => a.tentativas >= 3).sort((a, b) => a.pct - b.pct).slice(0, 8);

  // sequência de dias com estudo
  const dias = new Set(evolucao.map(e => e.dia));
  let sequencia = 0;
  const d0 = new Date(agora);
  if (!dias.has(dia(d0.toISOString()))) d0.setDate(d0.getDate() - 1);
  while (dias.has(dia(d0.toISOString()))) { sequencia++; d0.setDate(d0.getDate() - 1); }

  return {
    tentativas, acertos, erros: tentativas - acertos, pontos, distintas, ultimasCertas,
    aproveitamento: tentativas ? pontos / tentativas : 0,
    tempoMedioMs, porDisciplina, porAssunto, porAno, porOrigem, porDificuldade, evolucao, maisErradas, dificuldades, sequencia,
  };
}

export type Estatisticas = ReturnType<typeof calcularEstatisticas>;

/** Recomendações objetivas a partir dos dados reais do estudante. */
export function recomendar(est: Estatisticas, questoes: Questao[], revisoesPendentes: number) {
  const recs: { tipo: string; titulo: string; detalhe: string; filtro?: Record<string, unknown> }[] = [];
  if (revisoesPendentes > 0) recs.push({ tipo: 'revisao', titulo: `Revisar ${revisoesPendentes} ${revisoesPendentes === 1 ? 'questão' : 'questões'} do caderno de erros`, detalhe: 'A repetição espaçada indica que chegou a hora de rever estas questões.' });
  for (const a of est.dificuldades.slice(0, 3)) {
    if (a.pct >= 0.75) continue;
    const [disc, assunto] = a.chave.split('|');
    recs.push({ tipo: 'assunto', titulo: `Reforçar ${assunto}`, detalhe: `Aproveitamento de ${Math.round(a.pct * 100)}% em ${a.tentativas} tentativas.`, filtro: { disciplinas: [disc], assuntos: [assunto] } });
  }
  const praticados = new Set(est.porAssunto.map(a => a.chave));
  const todos = new Map<string, number>();
  for (const q of questoes) if (q.status === 'ok' && q.tipo !== 'red') todos.set(`${q.disciplina}|${q.assunto}`, (todos.get(`${q.disciplina}|${q.assunto}`) ?? 0) + 1);
  const nunca = [...todos.entries()].filter(([k]) => !praticados.has(k)).sort((a, b) => b[1] - a[1]);
  for (const [k, n] of nunca.slice(0, 2)) {
    const [disc, assunto] = k.split('|');
    recs.push({ tipo: 'novo', titulo: `Começar ${assunto}`, detalhe: `${n} questões disponíveis que você ainda não praticou.`, filtro: { disciplinas: [disc], assuntos: [assunto] } });
  }
  if (est.porOrigem.length === 2) {
    const real = est.porOrigem.find(o => o.chave === 'real')!; const ined = est.porOrigem.find(o => o.chave === 'inedita')!;
    if (real.tentativas >= 10 && ined.tentativas >= 10 && Math.abs(real.pct - ined.pct) > 0.15) {
      const pior = real.pct < ined.pct ? real : ined;
      recs.push({ tipo: 'origem', titulo: `Praticar mais ${pior.rotulo.toLowerCase()}`, detalhe: `Seu aproveitamento nelas é ${Math.round(pior.pct * 100)}%.`, filtro: { origem: pior.chave } });
    }
  }
  return recs.slice(0, 5);
}

/** Repetição espaçada (Leitner): intervalos em dias por caixa. */
export const INTERVALOS = [1, 3, 7, 14, 30];
export function proximaRevisao(caixaAtual: number | null, correta: boolean, agora = new Date()) {
  const caixa = correta ? Math.min((caixaAtual ?? 0) + 1, 6) : 1;
  const dias = caixa >= 6 ? null : INTERVALOS[caixa - 1];
  const due = dias == null ? null : new Date(agora.getTime() + dias * 86400000).toISOString();
  return { caixa, due };
}
