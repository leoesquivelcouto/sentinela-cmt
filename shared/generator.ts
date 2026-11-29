import { filtrar, type EstadoUsuario, type FiltroQuestoes } from './filters.ts';
import { rng, shuffle } from './rng.ts';
import { isSimulavel, type Questao, DISCIPLINAS } from './types.ts';

/** `area` usa o campo subassunto (ex.: área de conhecimento do edital). */
export type Dimensao = 'disciplina' | 'assunto' | 'origem' | 'dificuldade' | 'area';
export type Ordem = 'agrupada' | 'aleatoria' | 'prova';

export interface ConfigSimulado {
  filtros: FiltroQuestoes;
  total: number;
  /** Quantidades exatas por categoria; cada dimensão informada deve somar `total`. */
  cotas?: Partial<Record<Dimensao, Record<string, number>>>;
  /** Seleção manual: ignora filtros e cotas, usa exatamente estas questões. */
  manual?: string[];
  ordem?: Ordem;
  /** Ordem dos blocos na ordenação agrupada: áreas (subassunto) e disciplinas, na sequência desejada. */
  prioridade?: string[];
  seed?: number;
}

export type ResultadoGeracao =
  | { ok: true; ids: string[]; disponiveis: number }
  | { ok: false; erro: string; detalhes: string[]; disponiveis: number };

export const MAX_QUESTOES = 120;

const valorDim = (q: Questao, d: Dimensao): string =>
  d === 'disciplina' ? q.disciplina : d === 'assunto' ? q.assunto : d === 'origem' ? q.origem : d === 'area' ? q.subassunto : q.dificuldade;

const ROTULO: Record<Dimensao, string> = { disciplina: 'matéria', assunto: 'assunto', origem: 'origem', dificuldade: 'dificuldade', area: 'área' };
const nomeCat = (d: Dimensao, c: string) =>
  d === 'disciplina' ? DISCIPLINAS[c] ?? c : d === 'origem' ? (c === 'real' ? 'questões reais' : 'questões inéditas') : c;

/** Ordena mantendo juntas as questões que usam o mesmo texto de apoio. */
export function ordenar(qs: Questao[], ordem: Ordem, rand: () => number, prioridade?: string[]): Questao[] {
  const chaveProva = (q: Questao) => `${q.prova}-${q.disciplina}-${String(q.numero ?? 99).padStart(2, '0')}-${q.id}`;
  if (ordem === 'prova') return qs.slice().sort((a, b) => chaveProva(a).localeCompare(chaveProva(b)));
  // agrupa por texto de apoio principal
  const grupos = new Map<string, Questao[]>();
  for (const q of qs) {
    const k = q.textos[0] ? `t:${q.textos[0]}` : `q:${q.id}`;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k)!.push(q);
  }
  let blocos = shuffle([...grupos.values()], rand).map(g => g.sort((a, b) => chaveProva(a).localeCompare(chaveProva(b))));
  if (ordem === 'agrupada') {
    const pos = (v: string) => { const i = prioridade?.indexOf(v) ?? -1; return i < 0 ? 99 : i; };
    const ordemDisc = prioridade?.length
      ? (b: Questao[]) => pos(b[0].subassunto) * 100 + pos(b[0].disciplina)
      : (b: Questao[]) => (b[0].disciplina === 'LP' ? 0 : 1);
    blocos = blocos.sort((a, b) => ordemDisc(a) - ordemDisc(b));
  }
  return blocos.flat();
}

export function gerarSimulado(banco: Questao[], cfg: ConfigSimulado, u?: EstadoUsuario): ResultadoGeracao {
  const seed = cfg.seed ?? Math.floor(Math.random() * 2 ** 31);
  const rand = rng(seed);
  const porId = new Map(banco.map(q => [q.id, q]));

  if (cfg.manual?.length) {
    const ids = [...new Set(cfg.manual)];
    const invalidas = ids.filter(i => !porId.has(i) || !isSimulavel(porId.get(i)!));
    if (invalidas.length) return { ok: false, erro: 'Há questões selecionadas que não podem entrar em simulados.', detalhes: invalidas.map(i => `${i}: sem gabarito válido ou inexistente`), disponiveis: ids.length - invalidas.length };
    if (ids.length > MAX_QUESTOES) return { ok: false, erro: `O limite é de ${MAX_QUESTOES} questões por simulado.`, detalhes: [], disponiveis: ids.length };
    const qs = ids.map(i => porId.get(i)!);
    return { ok: true, ids: ordenar(qs, cfg.ordem ?? 'agrupada', rand, cfg.prioridade).map(q => q.id), disponiveis: ids.length };
  }

  const pool = filtrar(banco.filter(isSimulavel), cfg.filtros, u);
  const total = cfg.total;
  if (!Number.isInteger(total) || total < 1) return { ok: false, erro: 'Informe uma quantidade de questões válida.', detalhes: [], disponiveis: pool.length };
  if (total > MAX_QUESTOES) return { ok: false, erro: `O limite é de ${MAX_QUESTOES} questões por simulado.`, detalhes: [], disponiveis: pool.length };
  if (pool.length < total) {
    return { ok: false, erro: `Há apenas ${pool.length} questões disponíveis com esses filtros (você pediu ${total}).`, detalhes: [], disponiveis: pool.length };
  }

  const dims = (Object.keys(cfg.cotas ?? {}) as Dimensao[]).filter(d => cfg.cotas![d] && Object.keys(cfg.cotas![d]!).length);
  const cotas: Record<string, Record<string, number>> = {};
  const detalhes: string[] = [];
  for (const d of dims) {
    const c: Record<string, number> = {};
    for (const [k, v] of Object.entries(cfg.cotas![d]!)) {
      if (!Number.isInteger(v) || v < 0) return { ok: false, erro: 'As quantidades devem ser números inteiros não negativos.', detalhes: [], disponiveis: pool.length };
      if (v > 0) c[k] = v;
    }
    const soma = Object.values(c).reduce((a, b) => a + b, 0);
    if (soma !== total) detalhes.push(`A soma por ${ROTULO[d]} (${soma}) é diferente do total (${total}).`);
    for (const [k, v] of Object.entries(c)) {
      const disp = pool.filter(q => valorDim(q, d) === k).length;
      if (disp < v) detalhes.push(`${nomeCat(d, k)}: pedidas ${v}, disponíveis ${disp}.`);
    }
    cotas[d] = c;
  }
  if (detalhes.length) return { ok: false, erro: 'Não há questões suficientes para essa composição.', detalhes, disponiveis: pool.length };

  // Elegíveis: pertencem a uma categoria com cota em todas as dimensões.
  const elegiveis = pool.filter(q => dims.every(d => (cotas[d][valorDim(q, d)] ?? 0) > 0));
  if (elegiveis.length < total) return { ok: false, erro: `Só ${elegiveis.length} questões atendem a todas as categorias escolhidas.`, detalhes: [], disponiveis: pool.length };

  const deficit = (falta: Record<string, Record<string, number>>) =>
    dims.reduce((s, d) => s + Object.values(falta[d]).reduce((a, b) => a + Math.abs(b), 0), 0);

  for (let tentativa = 0; tentativa < 60; tentativa++) {
    const ordemPool = shuffle(elegiveis, rand);
    const falta: Record<string, Record<string, number>> = Object.fromEntries(dims.map(d => [d, { ...cotas[d] }]));
    const escolhidas: Questao[] = [];
    const usadas = new Set<string>();
    // guloso: prioriza categorias mais escassas
    while (escolhidas.length < total) {
      let melhor: Questao | null = null; let melhorScore = -1;
      const disp: Record<string, Record<string, number>> = Object.fromEntries(dims.map(d => [d, {} as Record<string, number>]));
      const admissiveis = ordemPool.filter(q => !usadas.has(q.id) && dims.every(d => (falta[d][valorDim(q, d)] ?? 0) > 0));
      if (!admissiveis.length) break;
      for (const q of admissiveis) for (const d of dims) { const v = valorDim(q, d); disp[d][v] = (disp[d][v] ?? 0) + 1; }
      for (const q of admissiveis) {
        const score = dims.length ? dims.reduce((s, d) => s + falta[d][valorDim(q, d)] / disp[d][valorDim(q, d)], 0) : 1;
        if (score > melhorScore + 1e-9) { melhorScore = score; melhor = q; }
      }
      escolhidas.push(melhor!); usadas.add(melhor!.id);
      for (const d of dims) falta[d][valorDim(melhor!, d)]--;
    }
    // reparo por trocas
    if (escolhidas.length === total && deficit(falta) > 0) {
      for (let it = 0; it < 4000 && deficit(falta) > 0; it++) {
        const i = Math.floor(rand() * escolhidas.length);
        const cand = ordemPool[Math.floor(rand() * ordemPool.length)];
        if (usadas.has(cand.id)) continue;
        const sai = escolhidas[i];
        const antes = deficit(falta);
        for (const d of dims) { falta[d][valorDim(sai, d)]++; falta[d][valorDim(cand, d)]--; }
        if (deficit(falta) <= antes) { escolhidas[i] = cand; usadas.delete(sai.id); usadas.add(cand.id); }
        else for (const d of dims) { falta[d][valorDim(sai, d)]--; falta[d][valorDim(cand, d)]++; }
      }
    }
    if (escolhidas.length === total && deficit(falta) === 0) {
      return { ok: true, ids: ordenar(escolhidas, cfg.ordem ?? 'agrupada', rand, cfg.prioridade).map(q => q.id), disponiveis: pool.length };
    }
  }
  return {
    ok: false,
    erro: 'Não foi possível combinar exatamente todas as cotas ao mesmo tempo.',
    detalhes: ['Há questões suficientes em cada categoria, mas não na combinação pedida (por exemplo, poucas questões inéditas difíceis de um assunto). Reduza uma das cotas ou amplie os filtros.'],
    disponiveis: pool.length,
  };
}

/** Converte proporções (pesos) em quantidades inteiras que somam `total` (método do maior resto). */
export function distribuir(total: number, pesos: Record<string, number>): Record<string, number> {
  const ent = Object.entries(pesos).filter(([, p]) => p > 0);
  const soma = ent.reduce((s, [, p]) => s + p, 0);
  if (!soma) return {};
  const base = ent.map(([k, p]) => { const x = (total * p) / soma; return { k, n: Math.floor(x), r: x - Math.floor(x) }; });
  let resto = total - base.reduce((s, b) => s + b.n, 0);
  base.sort((a, b) => b.r - a.r);
  for (const b of base) { if (resto <= 0) break; b.n++; resto--; }
  return Object.fromEntries(base.map(b => [b.k, b.n]));
}
