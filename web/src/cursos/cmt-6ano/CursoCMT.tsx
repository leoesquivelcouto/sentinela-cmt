// Curso "Colégio Militar Tiradentes · 6º ano": ambiente completo, montado pela
// plataforma em /cursos/cmt-6ano. As páginas de estudo são as comuns a todos os cursos
// (cursos/comum); aqui fica só a configuração do curso.
import { AmbienteCurso } from '../comum/AmbienteCurso.tsx';
import type { ConfigCurso } from '../../plataforma/configCurso.tsx';

export const SLUG = 'cmt-6ano';
export const BASE = `/cursos/${SLUG}`;

export const CONFIG_CMT: ConfigCurso = {
  slug: SLUG,
  marca: 'CMT · 6º ANO',
  instituicao: 'Preparação para o Colégio Militar Tiradentes – 6º ano',
  disciplinas: [{ id: 'LP', nome: 'Português' }, { id: 'MA', nome: 'Matemática' }],
  dados: 'data/',
  biblioteca: 'arquivos/biblioteca.json',
  provas: 'arquivos/provas/',
  progresso: 'raiz',
  porMateriaInicial: { LP: 10, MA: 10 },
  rotuloOrdemAgrupada: 'Português, depois Matemática',
  resumoBiblioteca: '14 provas oficiais para ver e baixar',
  modelos: [
    { nome: 'Prova no formato oficial', descricao: '30 reais · 15 Português + 15 Matemática · 3 h', cfg: { origem: 'real', total: 30, dist: 'materia', porMateria: { LP: 15, MA: 15 }, modo: 'prova', cronometro: true, limite: 180, titulo: 'Prova no formato oficial' } },
    { nome: 'Treino rápido', descricao: '10 questões misturadas com correção imediata', cfg: { origem: 'mix', propReal: 50, total: 10, dist: 'auto', modo: 'estudo_imediato', cronometro: false, titulo: 'Treino rápido' } },
    { nome: 'Refazer o que errei', descricao: 'Questões erradas na última tentativa', cfg: { origem: 'todas', total: 10, dist: 'auto', situacao: ['erradas'], modo: 'estudo_imediato', titulo: 'Revisão dos erros' } },
    { nome: 'Só inéditas', descricao: '20 inéditas, 10 de cada matéria', cfg: { origem: 'inedita', total: 20, dist: 'materia', porMateria: { LP: 10, MA: 10 }, modo: 'prova', titulo: 'Simulado de inéditas' } },
  ],
};

export default function CursoCMT() {
  return <AmbienteCurso config={CONFIG_CMT} />;
}
