// Configuração do curso SEEDF (separada do módulo para poder ser usada sem carregar a interface).
import { ScrollText } from 'lucide-react';
import type { ConfigCurso } from '../../plataforma/configCurso.tsx';

export const SLUG = 'seedf-pedagogia';

/** Áreas da prova objetiva do Edital n.º 31/2022, com o número de itens e a nota mínima de cada uma. */
export const AREAS = [
  { id: 'Conhecimentos básicos', nome: 'Conhecimentos básicos', itens: 40, minimo: 10 },
  { id: 'Conhecimentos complementares', nome: 'Conhecimentos complementares', itens: 30, minimo: 8 },
  { id: 'Conhecimentos específicos', nome: 'Conhecimentos específicos', itens: 50, minimo: 12 },
];
const OFICIAL = { dist: 'area', porArea: { 'Conhecimentos básicos': 40, 'Conhecimentos complementares': 30, 'Conhecimentos específicos': 50 }, modo: 'prova', cronometro: true, limite: 210, ordem: 'agrupada' };

export const CONFIG_SEEDF: ConfigCurso = {
  slug: SLUG,
  marca: 'SEEDF · PEDAGOGIA',
  instituicao: 'Preparação para a SEEDF – Professor de Educação Básica e Pedagogo',
  disciplinas: [
    { id: 'LP', nome: 'Português' },
    { id: 'TEC', nome: 'Tecnologia e informática' },
    { id: 'ADM', nome: 'Direito Administrativo' },
    { id: 'DF', nome: 'Conhecimentos do DF' },
    { id: 'LEG', nome: 'Legislação educacional' },
    { id: 'PED', nome: 'Temas pedagógicos' },
    { id: 'ATV', nome: 'Anos iniciais e inclusão' },
    { id: 'OE', nome: 'Orientação educacional' },
  ],
  dados: `cursos/${SLUG}/data/`,
  biblioteca: `cursos/${SLUG}/arquivos/biblioteca.json`,
  provas: `cursos/${SLUG}/arquivos/provas/`,
  progresso: 'curso',
  areas: AREAS,
  notaLiquida: true,
  minimoTotal: 34,
  textoMinimos: {
    completo: 'Mínimos do Edital n.º 31/2022: 10 pontos em básicos, 8 em complementares, 12 em específicos e 34 no total.',
    parcial: 'Para comparar com os mínimos do edital, faça o simulado no formato oficial (120 itens: 40 + 30 + 50).',
  },
  prioridade: [...AREAS.map(a => a.id), 'LP', 'TEC', 'ADM', 'DF', 'LEG', 'PED', 'ATV', 'OE'],
  porMateriaInicial: { LP: 4, LEG: 6, PED: 10 },
  rotuloOrdemAgrupada: 'Básicos, complementares e específicos',
  resumoBiblioteca: '6 provas, gabaritos oficiais e 5 editais',
  extras: [{ to: '/edital', rotulo: 'O que cai', icone: ScrollText }],
  modelos: [
    { nome: 'Prova no formato oficial', descricao: '120 itens reais · 40 básicos + 30 complementares + 50 específicos · nota líquida', cfg: { ...OFICIAL, origem: 'real', titulo: 'Prova no formato oficial' } },
    { nome: 'Formato oficial só com inéditas', descricao: '120 itens inéditos na mesma divisão por área', cfg: { ...OFICIAL, origem: 'inedita', titulo: 'Simulado oficial de inéditas' } },
    { nome: 'Treino rápido', descricao: '20 itens misturados com correção imediata', cfg: { origem: 'mix', propReal: 50, total: 20, dist: 'auto', modo: 'estudo_imediato', cronometro: false, titulo: 'Treino rápido' } },
    { nome: 'Refazer o que errei', descricao: 'Itens errados na última tentativa', cfg: { origem: 'todas', total: 20, dist: 'auto', situacao: ['erradas'], modo: 'estudo_imediato', cronometro: false, titulo: 'Revisão dos erros' } },
  ],
};
