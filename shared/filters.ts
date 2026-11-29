import type { Dificuldade, Disciplina, Questao, Tipo } from './types.ts';

export type Situacao = 'nao_respondidas' | 'respondidas' | 'acertadas' | 'erradas' | 'favoritas';

export interface FiltroQuestoes {
  origem?: 'todas' | 'real' | 'inedita';
  disciplinas?: Disciplina[];
  assuntos?: string[];
  anos?: number[];
  provas?: string[];
  dificuldades?: Dificuldade[];
  tipos?: Tipo[];
  /** Combinadas com "OU": ex. erradas OU favoritas. */
  situacao?: Situacao[];
  busca?: string;
  /** Incluir questões que exigem consultar a prova original (textos de terceiros resumidos). Padrão: sim. */
  incluirDependentes?: boolean;
}

export interface EstadoUsuario {
  /** Resultado da última tentativa de cada questão. */
  ultimo: Map<string, boolean>;
  favoritos: Set<string>;
}

export const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function textoBusca(q: Questao): string {
  return normalizar([q.id, q.assunto, q.subassunto, q.enunciado, ...q.alternativas.map(a => a.texto), ...q.itens.map(i => i.texto)].join(' '));
}

const cacheBusca = new WeakMap<Questao, string>();
function buscaDe(q: Questao) {
  let s = cacheBusca.get(q);
  if (!s) { s = textoBusca(q); cacheBusca.set(q, s); }
  return s;
}

export function filtrar(qs: Questao[], f: FiltroQuestoes, u?: EstadoUsuario): Questao[] {
  const termos = f.busca ? normalizar(f.busca).split(/\s+/).filter(Boolean) : [];
  return qs.filter(q => {
    if (f.origem && f.origem !== 'todas' && q.origem !== f.origem) return false;
    if (f.disciplinas?.length && !f.disciplinas.includes(q.disciplina)) return false;
    if (f.assuntos?.length && !f.assuntos.includes(q.assunto)) return false;
    if (f.anos?.length && !f.anos.includes(q.ano)) return false;
    if (f.provas?.length && !f.provas.includes(q.prova)) return false;
    if (f.dificuldades?.length && !f.dificuldades.includes(q.dificuldade)) return false;
    if (f.tipos?.length && !f.tipos.includes(q.tipo)) return false;
    if (f.incluirDependentes === false && q.dependeOriginal) return false;
    if (f.situacao?.length) {
      const ult = u?.ultimo.get(q.id);
      const ok = f.situacao.some(s =>
        s === 'nao_respondidas' ? ult === undefined :
        s === 'respondidas' ? ult !== undefined :
        s === 'acertadas' ? ult === true :
        s === 'erradas' ? ult === false :
        u?.favoritos.has(q.id) ?? false);
      if (!ok) return false;
    }
    if (termos.length) {
      const b = buscaDe(q);
      if (!termos.every(t => b.includes(t))) return false;
    }
    return true;
  });
}
