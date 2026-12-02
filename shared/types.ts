// Tipos compartilhados entre servidor, cliente e testes.

export type Origem = 'real' | 'inedita';
/** Código da disciplina dentro do curso (ex.: LP, MA no CMT). Cada curso define os seus. */
export type Disciplina = string;
export type Tipo = 'me' | 'ce' | 'red';
export type Status = 'ok' | 'anulada' | 'defeituosa' | 'indeterminada' | 'discursiva';
export type Dificuldade = 'Fácil' | 'Médio' | 'Difícil';

export interface Figura { src: string; w: number; h: number }

export interface Questao {
  id: string;
  origem: Origem;
  prova: string;          // PS2019
  ano: number;            // 2019
  anoLetivo: number;
  disciplina: Disciplina;
  numero: number | null;
  assunto: string;
  subassunto: string;
  dificuldade: Dificuldade;
  tipo: Tipo;
  enunciado: string;
  alternativas: { letra: string; texto: string }[];
  itens: { rotulo: string; texto: string }[];
  rodape: string;
  gabarito: string | string[] | null;
  gabaritoFonte: 'oficial' | 'proposto' | 'elaborado' | null;
  status: Status;
  resolucao: string | null;
  nota: string | null;
  textos: string[];
  figuras: Figura[];
  imagemOmitida: boolean;
  dependeOriginal: boolean;
  fonte: { arquivo: string; pagina: number | null } | null;
  baseId: string | null;
}

export interface Texto {
  id: string;
  prova: string | null;
  tipo: 'integral' | 'resumo' | 'novo';
  titulo: string | null;
  conteudo: string;
  credito: string | null;
  arquivo: string | null;
  pagina: number | null;
  figuras: Figura[];
  imagemOmitida: boolean;
  /** Texto reproduzido linha a linha, como na prova: os itens citam "linha N". */
  linhasNumeradas?: boolean;
}

/** Resposta do estudante: letra (múltipla escolha) ou lista C/E/null (certo/errado). */
export type Resposta = string | (string | null)[] | null;

export interface Correcao {
  respondida: boolean;
  correta: boolean;
  /** Pontuação de 0 a 1 (itens C/E valem frações). */
  pontos: number;
  itens?: (boolean | null)[];
}

/** Nomes das disciplinas de todos os cursos (os códigos são únicos na plataforma). */
export const DISCIPLINAS: Record<Disciplina, string> = {
  LP: 'Português', MA: 'Matemática',
  // SEEDF · Professor e Pedagogo
  TEC: 'Tecnologia e informática', ADM: 'Direito Administrativo', DF: 'Conhecimentos do DF', LEG: 'Legislação educacional',
  PED: 'Temas pedagógicos', ATV: 'Anos iniciais e inclusão', OE: 'Orientação educacional',
  // PRF · Agente Administrativo
  ETI: 'Ética e conduta pública', RL: 'Raciocínio lógico', MAT: 'Matemática (2012)', EST: 'Estatística (2012)', INF: 'Informática',
  LPRF: 'Legislação relativa à PRF', DCO: 'Direito Constitucional', DAD: 'Direito Administrativo', ADMG: 'Administração', ARQ: 'Arquivologia',
  // CLDF · Policial Legislativo
  PLEG: 'Lei Orgânica do DF e Regimento Interno da CLDF', RDF: 'Realidade do DF', LSDF: 'Regime jurídico dos servidores do DF',
  ING: 'Inglês', ESP: 'Espanhol', DPE: 'Direito Penal', DPP: 'Direito Processual Penal', SEGP: 'Legislação de segurança pública',
  PSOC: 'Primeiros socorros', TPOL: 'Técnicas policiais e segurança',
};
export const nomeDisciplina = (d: Disciplina) => DISCIPLINAS[d] ?? d;
export const DIFICULDADES: Dificuldade[] = ['Fácil', 'Médio', 'Difícil'];

/** Uma questão só entra em simulados e estatísticas se tiver gabarito válido e for respondível pelo próprio banco. */
export function isSimulavel(q: Questao): boolean {
  if (q.status !== 'ok' || q.tipo === 'red' || q.gabarito == null) return false;
  const blob = q.alternativas.map(a => a.texto).join(' ');
  return !blob.includes('trecho da letra suprimido');
}
