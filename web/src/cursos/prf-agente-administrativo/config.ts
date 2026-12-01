// Configuração do curso PRF · Agente Administrativo (separada do módulo para poder ser usada sem carregar a interface).
import { ScrollText } from 'lucide-react';
import type { ConfigCurso } from '../../plataforma/configCurso.tsx';

export const SLUG = 'prf-agente-administrativo';

/** Áreas da prova objetiva do Edital n.º 1/2012 (Cespe/UnB), com o número de itens e a nota mínima de cada uma. */
export const AREAS = [
  { id: 'Conhecimentos básicos', nome: 'Conhecimentos básicos', itens: 50, minimo: 10 },
  { id: 'Conhecimentos específicos', nome: 'Conhecimentos específicos', itens: 70, minimo: 21 },
];

/** Prova da Funcab (Edital n.º 01/2014): 60 questões de múltipla escolha, com quantidade e peso por disciplina. */
export const FUNCAB = {
  questoes: { LP: 12, ETI: 6, RL: 6, DCO: 6, DAD: 6, ADMG: 6, ARQ: 6, INF: 6, LPRF: 6 } as Record<string, number>,
  pesos: { LP: 2, ETI: 1, RL: 1, DCO: 1.5, DAD: 1.5, ADMG: 1.5, ARQ: 1.5, INF: 1.5, LPRF: 1.5 } as Record<string, number>,
};

const CESPE = { dist: 'area', porArea: { 'Conhecimentos básicos': 50, 'Conhecimentos específicos': 70 }, tipos: ['ce'], modo: 'prova', cronometro: true, limite: 210, ordem: 'agrupada' };
const FORMATO_FUNCAB = { dist: 'materia', porMateria: FUNCAB.questoes, tipos: ['me'], modo: 'prova', cronometro: true, limite: 210, ordem: 'agrupada' };

export const CONFIG_PRF: ConfigCurso = {
  slug: SLUG,
  marca: 'PRF · AGENTE ADM',
  instituicao: 'Preparação para a PRF – Agente Administrativo',
  disciplinas: [
    { id: 'LP', nome: 'Português' },
    { id: 'ETI', nome: 'Ética e conduta pública' },
    { id: 'RL', nome: 'Raciocínio lógico' },
    { id: 'MAT', nome: 'Matemática (2012)' },
    { id: 'INF', nome: 'Informática' },
    { id: 'LPRF', nome: 'Legislação relativa à PRF' },
    { id: 'DCO', nome: 'Direito Constitucional' },
    { id: 'DAD', nome: 'Direito Administrativo' },
    { id: 'ADMG', nome: 'Administração' },
    { id: 'ARQ', nome: 'Arquivologia' },
    { id: 'EST', nome: 'Estatística (2012)' },
  ],
  dados: `cursos/${SLUG}/data/`,
  biblioteca: `cursos/${SLUG}/arquivos/biblioteca.json`,
  provas: `cursos/${SLUG}/arquivos/provas/`,
  progresso: 'curso',
  areas: AREAS,
  notaLiquida: true,
  minimoTotal: 36,
  textoMinimos: {
    completo: 'Mínimos do Edital n.º 1/2012 (Cespe): 10 pontos em básicos, 21 em específicos e 36 no total.',
    parcial: 'Para comparar com os mínimos do edital de 2012, faça o formato Cespe completo (120 itens: 50 + 70).',
  },
  pesos: {
    porDisciplina: FUNCAB.pesos,
    minimoPercentual: 0.3,
    totalOficial: 90,
    descricao: 'pesos do Edital n.º 01/2014 (Funcab): Português 2, Ética e Raciocínio lógico 1, demais 1,5',
  },
  prioridade: [...AREAS.map(a => a.id), 'LP', 'ETI', 'RL', 'MAT', 'INF', 'LPRF', 'DCO', 'DAD', 'ADMG', 'ARQ', 'EST'],
  porMateriaInicial: { LP: 6, DAD: 6, DCO: 4, INF: 4 },
  rotuloOrdemAgrupada: 'Básicos e depois específicos',
  resumoBiblioteca: '3 provas, gabaritos oficiais e 2 editais',
  extras: [{ to: '/edital', rotulo: 'O que cai', icone: ScrollText }],
  modelos: [
    { nome: 'Formato Funcab (2014)', descricao: '60 questões reais de múltipla escolha · Português 12 e 6 de cada matéria · pontuação com pesos', cfg: { ...FORMATO_FUNCAB, origem: 'real', titulo: 'Prova no formato Funcab' } },
    { nome: 'Formato Funcab só com inéditas', descricao: '60 questões inéditas de múltipla escolha na mesma divisão', cfg: { ...FORMATO_FUNCAB, origem: 'inedita', titulo: 'Simulado Funcab de inéditas' } },
    { nome: 'Formato Cespe (2012)', descricao: '120 itens de certo ou errado · 50 básicos + 70 específicos · nota líquida', cfg: { ...CESPE, origem: 'todas', titulo: 'Prova no formato Cespe' } },
    { nome: 'Treino rápido', descricao: '20 questões misturadas com correção imediata', cfg: { origem: 'mix', propReal: 50, total: 20, dist: 'auto', tipos: [], modo: 'estudo_imediato', cronometro: false, titulo: 'Treino rápido' } },
    { nome: 'Refazer o que errei', descricao: 'Questões erradas na última tentativa', cfg: { origem: 'todas', total: 20, dist: 'auto', tipos: [], situacao: ['erradas'], modo: 'estudo_imediato', cronometro: false, titulo: 'Revisão dos erros' } },
  ],
};
