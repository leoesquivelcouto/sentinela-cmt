// Configuração do curso CLDF · Policial Legislativo (separada do módulo para poder ser usada sem carregar a interface).
import { ScrollText } from 'lucide-react';
import type { ConfigCurso } from '../../plataforma/configCurso.tsx';
import type { Questao } from '../../../../shared/types.ts';

export const SLUG = 'cldf-policial-legislativo';

/** Rótulos das quatro provas no banco (campo `prova` das questões reais e das inéditas derivadas delas). */
export const PROVAS = {
  cespePolicial: '2005 · Cespe/UnB · Policial Legislativo',
  cespeInspetor: '2005 · Cespe/UnB · Inspetor',
  fccAgente: '2018 · FCC · Agente',
  fccInspetor: '2018 · FCC · Inspetor',
};

/** Áreas das provas objetivas do Edital n.º 1/2005 (Cespe/UnB), iguais para Policial Legislativo e Inspetor. */
export const AREAS = [
  { id: 'Conhecimentos básicos', nome: 'Conhecimentos básicos', itens: 50, minimo: 10 },
  { id: 'Conhecimentos específicos', nome: 'Conhecimentos específicos', itens: 70, minimo: 21 },
];

/** Composição das provas objetivas da FCC (Edital n.º 4/2018), conferida com os cadernos aplicados. */
export const FCC = {
  agente: { LP: 15, PLEG: 7, RDF: 8, LSDF: 10, DAD: 8, DCO: 8, DPE: 4, DPP: 4, SEGP: 6 } as Record<string, number>,
  inspetor: { LP: 15, PLEG: 8, RDF: 5, ING: 2, DCO: 8, DAD: 8, DPE: 4, DPP: 4, SEGP: 6 } as Record<string, number>,
};

/** Matérias da P1 (Conhecimentos Gerais, peso 1) no edital de 2018; as demais são da P2. */
export const P1_FCC = new Set(['LP', 'PLEG', 'RDF', 'LSDF', 'ING', 'ESP']);
/** Peso da questão na prova da FCC: P1 vale 1; P2 vale 2 para Agente e 3 para Inspetor. */
export const pesoFCC = (q: Questao) => (P1_FCC.has(q.disciplina) ? 1 : q.prova === PROVAS.fccInspetor ? 3 : 2);

const cespe = (prova: string, limite: number) => ({ dist: 'area', porArea: { 'Conhecimentos básicos': 50, 'Conhecimentos específicos': 70 }, provas: [prova], tipos: ['ce'], modo: 'prova', cronometro: true, limite, ordem: 'agrupada' });
const fcc = (prova: string, porMateria: Record<string, number>, limite: number) => ({ dist: 'materia', porMateria, provas: [prova], tipos: ['me'], modo: 'prova', cronometro: true, limite, ordem: 'agrupada' });

export const CONFIG_CLDF: ConfigCurso = {
  slug: SLUG,
  marca: 'CLDF · POLÍCIA LEGISLATIVA',
  instituicao: 'Preparação para a CLDF – Polícia Legislativa',
  disciplinas: [
    { id: 'LP', nome: 'Português' },
    { id: 'PLEG', nome: 'Lei Orgânica do DF e Regimento Interno da CLDF' },
    { id: 'RDF', nome: 'Realidade do DF' },
    { id: 'LSDF', nome: 'Regime jurídico dos servidores do DF (2018)' },
    { id: 'ING', nome: 'Inglês (Inspetor 2018)' },
    { id: 'ESP', nome: 'Espanhol (Inspetor 2018)' },
    { id: 'DCO', nome: 'Direito Constitucional' },
    { id: 'DAD', nome: 'Direito Administrativo' },
    { id: 'DPE', nome: 'Direito Penal' },
    { id: 'DPP', nome: 'Direito Processual Penal' },
    { id: 'SEGP', nome: 'Legislação de segurança pública (2018)' },
    { id: 'TPOL', nome: 'Técnicas policiais e segurança (2005)' },
    { id: 'PSOC', nome: 'Primeiros socorros (2005)' },
  ],
  dados: `cursos/${SLUG}/data/`,
  biblioteca: `cursos/${SLUG}/arquivos/biblioteca.json`,
  provas: `cursos/${SLUG}/arquivos/provas/`,
  progresso: 'curso',
  areas: AREAS,
  notaLiquida: true,
  minimoTotal: 36,
  textoMinimos: {
    completo: 'Mínimos do Edital n.º 1/2005 (Cespe): 10 pontos em básicos, 21 em específicos e 36 no total.',
    parcial: 'Para comparar com os mínimos do edital de 2005, faça um formato Cespe completo (120 itens: 50 + 70).',
  },
  pesos: {
    peso: pesoFCC,
    descricao: 'pesos do Edital n.º 4/2018 (FCC): conhecimentos gerais 1; específicos 2 (Agente) ou 3 (Inspetor)',
    observacao: 'Na FCC, os acertos de cada prova viram nota padronizada (a média dos candidatos vale 50) antes dos pesos, e o corte foi de 180 pontos para Agente e 240 para Inspetor nessa escala, que depende do desempenho do grupo. Aqui a soma é bruta, para você comparar as suas tentativas.',
  },
  prioridade: [...AREAS.map(a => a.id), 'LP', 'PLEG', 'RDF', 'LSDF', 'ING', 'ESP', 'DCO', 'DAD', 'DPE', 'DPP', 'SEGP', 'TPOL', 'PSOC'],
  porMateriaInicial: { LP: 6, PLEG: 4, DCO: 4, DPP: 4 },
  rotuloOrdemAgrupada: 'Gerais e depois específicos',
  resumoBiblioteca: '4 provas, gabaritos oficiais e 5 editais',
  extras: [{ to: '/edital', rotulo: 'O que cai', icone: ScrollText }],
  modelos: [
    { nome: 'Formato FCC · Agente (2018)', descricao: '70 questões de múltipla escolha da prova de Agente e suas inéditas · 40 gerais + 30 específicas · 4 h', cfg: { ...fcc(PROVAS.fccAgente, FCC.agente, 240), origem: 'todas', titulo: 'Prova no formato FCC · Agente' } },
    { nome: 'Formato FCC · Inspetor (2018)', descricao: '60 questões de múltipla escolha da prova de Inspetor e suas inéditas · 30 gerais + 30 específicas · 5 h', cfg: { ...fcc(PROVAS.fccInspetor, FCC.inspetor, 300), origem: 'todas', titulo: 'Prova no formato FCC · Inspetor' } },
    { nome: 'FCC · Agente só com inéditas', descricao: '70 inéditas de múltipla escolha na divisão da prova de Agente', cfg: { ...fcc(PROVAS.fccAgente, FCC.agente, 240), origem: 'inedita', titulo: 'Simulado FCC de inéditas · Agente' } },
    { nome: 'Formato Cespe · Policial (2005)', descricao: '120 itens de certo ou errado da prova de Policial Legislativo e inéditas · 50 + 70 · nota líquida', cfg: { ...cespe(PROVAS.cespePolicial, 210), origem: 'todas', titulo: 'Prova no formato Cespe · Policial Legislativo' } },
    { nome: 'Formato Cespe · Inspetor (2005)', descricao: '120 itens de certo ou errado da prova de Inspetor e inéditas · 50 + 70 · nota líquida', cfg: { ...cespe(PROVAS.cespeInspetor, 270), origem: 'todas', titulo: 'Prova no formato Cespe · Inspetor' } },
    { nome: 'Treino rápido', descricao: '20 questões misturadas com correção imediata', cfg: { origem: 'mix', propReal: 50, total: 20, dist: 'auto', tipos: [], modo: 'estudo_imediato', cronometro: false, titulo: 'Treino rápido' } },
    { nome: 'Refazer o que errei', descricao: 'Questões erradas na última tentativa', cfg: { origem: 'todas', total: 20, dist: 'auto', tipos: [], situacao: ['erradas'], modo: 'estudo_imediato', cronometro: false, titulo: 'Revisão dos erros' } },
  ],
};
