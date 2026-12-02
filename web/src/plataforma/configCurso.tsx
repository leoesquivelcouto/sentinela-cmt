// Configuração de um curso com módulo completo.
//
// As páginas de estudo (banco de questões, simulados, biblioteca, desempenho…) são
// as mesmas para todos os cursos; o que muda de um curso para outro — disciplinas,
// onde ficam os dados, modelos de simulado, textos da marca — vem daqui.
import { createContext, useContext, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { Questao } from '../../../shared/types.ts';

export interface ModeloSimulado {
  nome: string;
  descricao: string;
  /** Campos do editor de simulado (ver NovoSimulado). */
  cfg: Record<string, unknown>;
}

export interface Area { id: string; nome: string; itens: number; minimo?: number }

export interface ConfigCurso {
  slug: string;
  /** Linha curta sob o nome da marca na lateral (ex.: "CMT · 6º ANO"). */
  marca: string;
  /** Cabeçalho padrão dos PDFs gerados. */
  instituicao: string;
  /** Disciplinas na ordem de exibição. */
  disciplinas: { id: string; nome: string }[];
  /** Pasta (relativa ao site) com questoes.json e textos.json. */
  dados: string;
  /** Arquivo de índice da biblioteca (relativo ao site). */
  biblioteca: string;
  /** Pasta dos PDFs das provas citados pelas questões (relativa ao site). */
  provas: string;
  /** Onde o progresso fica no Firestore: na raiz do usuário (CMT, legado) ou em cursos/<slug>. */
  progresso: 'raiz' | 'curso';
  modelos: ModeloSimulado[];
  /** Composição inicial do editor de simulado, por disciplina. */
  porMateriaInicial: Record<string, number>;
  /** Rótulo da ordem agrupada no editor (ex.: "Português, depois Matemática"). */
  rotuloOrdemAgrupada: string;
  /** Ordem dos blocos (áreas e disciplinas) na ordenação agrupada. */
  prioridade?: string[];
  /** Áreas de conhecimento da prova (subassunto das questões), com número de itens e nota mínima. */
  areas?: Area[];
  /** Correção no estilo Cebraspe/Quadrix: cada item errado anula um certo (vale para os itens de certo ou errado). */
  notaLiquida?: boolean;
  /** Nota líquida mínima no total da prova completa, quando o edital a exige. */
  minimoTotal?: number;
  /** Explicação dos mínimos do edital e do formato que permite compará-los. */
  textoMinimos?: { completo: string; parcial: string };
  /**
   * Pontuação ponderada das questões de múltipla escolha. O peso vem de `peso(q)` (quando depende da prova ou do cargo)
   * ou de `porDisciplina`. `minimoPercentual` e `totalOficial` só aparecem quando o edital os define em pontos brutos.
   */
  pesos?: {
    porDisciplina?: Record<string, number>;
    peso?: (q: Questao) => number;
    minimoPercentual?: number;
    totalOficial?: number;
    descricao: string;
    /** Explicação exibida sob a pontuação (ex.: quando o edital usa nota padronizada). */
    observacao?: string;
  };
  /** Texto do atalho da biblioteca no painel. */
  resumoBiblioteca: string;
  /** Páginas extras do curso, exibidas na navegação. */
  extras?: { to: string; rotulo: string; icone: LucideIcon }[];
}

const Ctx = createContext<ConfigCurso | null>(null);

export function ProvedorCurso({ config, children }: { config: ConfigCurso; children: ReactNode }) {
  return <Ctx.Provider value={config}>{children}</Ctx.Provider>;
}

export function useCurso(): ConfigCurso {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCurso fora de um curso.');
  return c;
}

export const nomeDisc = (c: ConfigCurso, id: string) => c.disciplinas.find(d => d.id === id)?.nome ?? id;
