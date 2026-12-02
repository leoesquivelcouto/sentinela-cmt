// Catálogo de cursos da plataforma.
//
// Este arquivo é a única fonte da verdade sobre quais cursos existem, em que
// categoria ficam e qual é a identidade visual de cada um. Para incluir um curso
// novo basta acrescentar uma entrada aqui (ver docs/NOVO-CURSO.md); a página do
// curso, o card no catálogo, a busca e a navegação passam a existir automaticamente.
// Um curso só deixa de ser "em preparação" quando ganha um módulo (`modulo`), que é
// carregado sob demanda e monta o ambiente completo do curso.
import type { ComponentType } from 'react';
import {
  Apple, Atom, BadgeCheck, Banknote, BookOpenCheck, FileStack, Briefcase, Building2, Code, Flame, Gavel, GraduationCap, HardHat, HeartPulse,
  Landmark, Laptop, Library, type LucideIcon, Medal, Monitor, PenLine, Scale, School, Shield, ShieldCheck, ShieldHalf, Siren, Users,
} from 'lucide-react';

export type Padrao = 'contorno' | 'grade' | 'diagonal' | 'circulos' | 'ondas' | 'pontos';

export interface Categoria {
  id: string;
  nome: string;
  descricao: string;
  icone: LucideIcon;
  padrao: Padrao;
}

export interface Curso {
  slug: string;
  titulo: string;
  /** Linha curta exibida no card (banca, nível ou foco). */
  subtitulo: string;
  categoria: string;
  /** Descrição objetiva do escopo do curso; não descreve conteúdo que ainda não existe. */
  descricao: string;
  icone: LucideIcon;
  /** Matiz (0–360) da identidade do curso; a plataforma deriva capa, destaque e selos dela. */
  matiz: number;
  /** Palavras extras para a busca do catálogo. */
  termos?: string[];
  /** Números reais do curso, exibidos no card quando ele já tem conteúdo. */
  numeros?: { valor: string; rotulo: string }[];
  /** Ambiente completo do curso, carregado sob demanda. Ausente = curso em preparação. */
  modulo?: () => Promise<{ default: ComponentType }>;
}

export const CATEGORIAS: Categoria[] = [
  { id: 'escolar', nome: 'Preparação escolar', descricao: 'Exames de admissão, colégios militares e reforço do ensino básico.', icone: School, padrao: 'contorno' },
  { id: 'seguranca', nome: 'Segurança pública', descricao: 'Concursos das polícias, bombeiros e forças de segurança.', icone: Shield, padrao: 'diagonal' },
  { id: 'concursos', nome: 'Concursos públicos', descricao: 'Carreiras administrativas em tribunais, autarquias e bancos públicos.', icone: Landmark, padrao: 'grade' },
  { id: 'direito', nome: 'Direito', descricao: 'Exame de Ordem e as disciplinas jurídicas mais cobradas.', icone: Scale, padrao: 'circulos' },
  { id: 'educacao', nome: 'Educação e Pedagogia', descricao: 'Formação pedagógica e concursos para o magistério.', icone: GraduationCap, padrao: 'ondas' },
  { id: 'gestao', nome: 'Administração e Gestão', descricao: 'Administração geral, pública e gestão de pessoas.', icone: Briefcase, padrao: 'grade' },
  { id: 'tecnologia', nome: 'Informática e Tecnologia', descricao: 'Informática para concursos, programação e desenvolvimento.', icone: Monitor, padrao: 'pontos' },
  { id: 'tecnicos', nome: 'Cursos técnicos', descricao: 'Formações técnicas de nível médio.', icone: HardHat, padrao: 'diagonal' },
  { id: 'vestibulares', nome: 'ENEM e vestibulares', descricao: 'Acesso ao ensino superior.', icone: Atom, padrao: 'circulos' },
];

export const CURSOS: Curso[] = [
  {
    slug: 'cmt-6ano', titulo: 'Colégio Militar Tiradentes · 6º ano', subtitulo: 'Exame Intelectual · PMDF', categoria: 'escolar', icone: ShieldCheck, matiz: 40,
    descricao: 'Provas oficiais de 2013 a 2026, questões inéditas no mesmo estilo, simulados personalizáveis, PDFs para impressão e estatísticas de desempenho.',
    termos: ['cmt', 'pmdf', 'polícia militar', 'colégio militar', 'brasília', 'df', 'português', 'matemática', '6º ano', 'sexto ano'],
    numeros: [{ valor: '1.260', rotulo: 'questões' }, { valor: '14', rotulo: 'provas oficiais' }, { valor: '99', rotulo: 'arquivos' }],
    modulo: () => import('../cursos/cmt-6ano/CursoCMT.tsx'),
  },
  { slug: 'colegios-militares-exercito', titulo: 'Colégios Militares do Exército · 6º ano', subtitulo: 'Concurso de admissão · SCMB', categoria: 'escolar', icone: Medal, matiz: 95, descricao: 'Preparação para o concurso de admissão ao 6º ano dos Colégios Militares do Sistema Colégio Militar do Brasil.', termos: ['cmb', 'exército', 'colégio militar'] },
  { slug: 'reforco-fundamental', titulo: 'Reforço · Ensino Fundamental II', subtitulo: '6º ao 9º ano', categoria: 'escolar', icone: BookOpenCheck, matiz: 200, descricao: 'Revisão dos conteúdos do 6º ao 9º ano do Ensino Fundamental.', termos: ['escola', 'fundamental'] },

  {
    slug: 'cldf-policial-legislativo', titulo: 'CLDF · Policial Legislativo', subtitulo: 'Câmara Legislativa do DF · Agente e Inspetor', categoria: 'seguranca', icone: ShieldHalf, matiz: 235,
    descricao: 'Provas da Polícia Legislativa da CLDF (Cespe 2005 e FCC 2018, Agente e Inspetor) com gabarito oficial, duas questões inéditas por questão, simulados nos dois formatos e o mapa do que cai.',
    termos: ['cldf', 'câmara legislativa', 'polícia legislativa', 'policial legislativo', 'agente de polícia legislativa', 'inspetor', 'técnico legislativo', 'consultor técnico-legislativo', 'fcc', 'cespe', 'cebraspe', 'df', 'brasília', 'lei orgânica', 'regimento interno', 'direito penal', 'processo penal', 'múltipla escolha', 'certo ou errado'],
    numeros: [{ valor: '1.116', rotulo: 'questões' }, { valor: '4', rotulo: 'provas oficiais' }, { valor: '16', rotulo: 'arquivos' }],
    modulo: () => import('../cursos/cldf-policial-legislativo/CursoCLDF.tsx'),
  },
  { slug: 'soldado-pm', titulo: 'Soldado da Polícia Militar', subtitulo: 'Concursos estaduais', categoria: 'seguranca', icone: Siren, matiz: 220, descricao: 'Preparação para os concursos de soldado das polícias militares estaduais.', termos: ['pm', 'polícia militar', 'soldado'] },
  { slug: 'policia-civil', titulo: 'Polícia Civil · Agente e Escrivão', subtitulo: 'Concursos estaduais', categoria: 'seguranca', icone: BadgeCheck, matiz: 250, descricao: 'Preparação para os cargos de agente e escrivão das polícias civis.', termos: ['pc', 'agente', 'escrivão'] },
  { slug: 'prf', titulo: 'Polícia Rodoviária Federal', subtitulo: 'Policial Rodoviário Federal', categoria: 'seguranca', icone: Shield, matiz: 210, descricao: 'Preparação para o concurso de Policial Rodoviário Federal.', termos: ['prf', 'federal'] },
  { slug: 'bombeiros', titulo: 'Corpo de Bombeiros Militar', subtitulo: 'Soldado combatente', categoria: 'seguranca', icone: Flame, matiz: 12, descricao: 'Preparação para os concursos dos corpos de bombeiros militares.', termos: ['cbm', 'bombeiro'] },

  {
    slug: 'prf-agente-administrativo', titulo: 'PRF · Agente Administrativo', subtitulo: 'Polícia Rodoviária Federal · nível médio', categoria: 'concursos', icone: FileStack, matiz: 205,
    descricao: 'Provas de Agente Administrativo da PRF (Cespe 2012 e Funcab 2014) com gabarito oficial, duas questões inéditas por questão, simulados nos dois formatos e o mapa do que cai.',
    termos: ['prf', 'polícia rodoviária federal', 'agente administrativo', 'administrativo', 'nível médio', 'funcab', 'cespe', 'cebraspe', 'múltipla escolha', 'certo ou errado', 'arquivologia', 'ética', 'raciocínio lógico'],
    numeros: [{ valor: '720', rotulo: 'questões' }, { valor: '3', rotulo: 'provas oficiais' }, { valor: '9', rotulo: 'arquivos' }],
    modulo: () => import('../cursos/prf-agente-administrativo/CursoPRF.tsx'),
  },
  { slug: 'tribunais', titulo: 'Tribunais · Técnico Judiciário', subtitulo: 'Área administrativa', categoria: 'concursos', icone: Landmark, matiz: 280, descricao: 'Preparação para os cargos de técnico judiciário dos tribunais.', termos: ['trt', 'tre', 'tjdft', 'judiciário'] },
  { slug: 'inss', titulo: 'INSS · Técnico do Seguro Social', subtitulo: 'Nível médio', categoria: 'concursos', icone: Building2, matiz: 160, descricao: 'Preparação para o cargo de Técnico do Seguro Social do INSS.', termos: ['previdência', 'seguro social'] },
  { slug: 'bancos-publicos', titulo: 'Bancos públicos · Escriturário', subtitulo: 'Banco do Brasil e Caixa', categoria: 'concursos', icone: Banknote, matiz: 130, descricao: 'Preparação para os cargos de escriturário e técnico bancário dos bancos públicos.', termos: ['banco do brasil', 'caixa', 'bancário'] },

  { slug: 'oab-1-fase', titulo: 'Exame da OAB · 1ª fase', subtitulo: 'Prova objetiva', categoria: 'direito', icone: Gavel, matiz: 350, descricao: 'Preparação para a prova objetiva do Exame de Ordem Unificado.', termos: ['oab', 'ordem', 'advocacia'] },
  { slug: 'direito-constitucional', titulo: 'Direito Constitucional', subtitulo: 'Para concursos e OAB', categoria: 'direito', icone: Scale, matiz: 5, descricao: 'Estudo da Constituição Federal voltado a concursos e ao Exame de Ordem.', termos: ['constituição', 'cf'] },
  { slug: 'direito-administrativo', titulo: 'Direito Administrativo', subtitulo: 'Para concursos e OAB', categoria: 'direito', icone: Library, matiz: 330, descricao: 'Estudo do Direito Administrativo voltado a concursos e ao Exame de Ordem.', termos: ['administração pública'] },

  {
    slug: 'seedf-pedagogia', titulo: 'SEEDF · Professor e Pedagogo', subtitulo: 'Secretaria de Educação do DF · Quadrix', categoria: 'educacao', icone: Apple, matiz: 165,
    descricao: 'Provas da SEEDF de 2017 a 2022 com gabarito oficial, duas questões inéditas por item, simulados no formato do edital com nota líquida e o mapa do que cai.',
    termos: ['seedf', 'se-df', 'secretaria de educação', 'professor', 'pedagogo', 'pedagogia', 'orientador educacional', 'atividades', 'anos iniciais', 'quadrix', 'cespe', 'cebraspe', 'magistério', 'df', 'brasília', 'certo ou errado'],
    numeros: [{ valor: '1.980', rotulo: 'questões' }, { valor: '6', rotulo: 'provas oficiais' }, { valor: '21', rotulo: 'arquivos' }],
    modulo: () => import('../cursos/seedf-pedagogia/CursoSEEDF.tsx'),
  },
  { slug: 'professor-educacao-basica', titulo: 'Concursos para professor', subtitulo: 'Educação Básica', categoria: 'educacao', icone: PenLine, matiz: 45, descricao: 'Preparação para concursos do magistério da Educação Básica.', termos: ['magistério', 'docente'] },
  { slug: 'pedagogia', titulo: 'Pedagogia · Fundamentos da Educação', subtitulo: 'Formação pedagógica', categoria: 'educacao', icone: GraduationCap, matiz: 60, descricao: 'Fundamentos, legislação e práticas da educação.', termos: ['educação', 'didática'] },

  { slug: 'administracao-geral', titulo: 'Administração Geral e Pública', subtitulo: 'Para concursos', categoria: 'gestao', icone: Briefcase, matiz: 180, descricao: 'Administração geral e administração pública para concursos.', termos: ['gestão'] },
  { slug: 'gestao-de-pessoas', titulo: 'Gestão de Pessoas', subtitulo: 'Para concursos e mercado', categoria: 'gestao', icone: Users, matiz: 190, descricao: 'Gestão de pessoas nas organizações públicas e privadas.', termos: ['rh', 'recursos humanos'] },

  { slug: 'informatica-concursos', titulo: 'Informática para concursos', subtitulo: 'Noções de informática', categoria: 'tecnologia', icone: Laptop, matiz: 230, descricao: 'Noções de informática cobradas em concursos públicos.', termos: ['computação', 'windows', 'office'] },
  { slug: 'logica-de-programacao', titulo: 'Lógica de Programação', subtitulo: 'Primeiros passos', categoria: 'tecnologia', icone: Code, matiz: 265, descricao: 'Fundamentos de algoritmos e lógica de programação.', termos: ['algoritmos', 'programação'] },
  { slug: 'desenvolvimento-web', titulo: 'Desenvolvimento Web', subtitulo: 'Front-end e back-end', categoria: 'tecnologia', icone: Monitor, matiz: 245, descricao: 'Construção de sites e aplicações para a web.', termos: ['html', 'css', 'javascript'] },

  { slug: 'tecnico-enfermagem', titulo: 'Técnico em Enfermagem', subtitulo: 'Formação e concursos', categoria: 'tecnicos', icone: HeartPulse, matiz: 345, descricao: 'Formação técnica e concursos na área de enfermagem.', termos: ['saúde', 'enfermagem'] },
  { slug: 'seguranca-do-trabalho', titulo: 'Técnico em Segurança do Trabalho', subtitulo: 'Formação e concursos', categoria: 'tecnicos', icone: HardHat, matiz: 30, descricao: 'Formação técnica e concursos na área de segurança do trabalho.', termos: ['nr', 'segurança'] },

  { slug: 'enem', titulo: 'ENEM', subtitulo: 'Exame Nacional do Ensino Médio', categoria: 'vestibulares', icone: Atom, matiz: 275, descricao: 'Preparação para as quatro áreas do conhecimento e a redação do ENEM.', termos: ['enem', 'sisu', 'redação'] },
  { slug: 'vestibulares', titulo: 'Vestibulares', subtitulo: 'Universidades públicas', categoria: 'vestibulares', icone: GraduationCap, matiz: 300, descricao: 'Preparação para os vestibulares das universidades públicas.', termos: ['vestibular', 'universidade'] },
];

/** Ambientes que todo curso terá. O curso do CMT já implementa todos. */
export const MODULOS_PADRAO = [
  { id: 'questoes', nome: 'Banco de questões', descricao: 'Questões com filtros, resolução comentada e histórico.' },
  { id: 'simulados', nome: 'Simulados', descricao: 'Simulados sob medida, cronometrados e com correção.' },
  { id: 'materiais', nome: 'Provas e materiais', descricao: 'Provas anteriores, gabaritos e arquivos para baixar.' },
  { id: 'revisao', nome: 'Caderno de erros', descricao: 'Revisão espaçada das questões que você errou.' },
  { id: 'desempenho', nome: 'Desempenho', descricao: 'Estatísticas por disciplina, assunto e tempo.' },
] as const;

export const cursoPorSlug = (slug: string) => CURSOS.find(c => c.slug === slug);
export const categoriaPorId = (id: string) => CATEGORIAS.find(c => c.id === id)!;
export const disponivel = (c: Curso) => !!c.modulo;
export const caminhoCurso = (c: Curso | string) => `/cursos/${typeof c === 'string' ? c : c.slug}`;

/** Estilo CSS com as variáveis de identidade do curso. */
export function estiloCurso(c: Curso): Record<string, string | number> {
  return { '--curso-h': c.matiz } as Record<string, number>;
}

// cursos acessados recentemente (por aparelho; só conveniência de navegação)
const CHAVE_RECENTES = 'cursos-recentes';
export function lerRecentes(): string[] {
  try { return (JSON.parse(localStorage.getItem(CHAVE_RECENTES) ?? '[]') as string[]).filter(s => cursoPorSlug(s)); } catch { return []; }
}
export function registrarAcesso(slug: string) {
  try { localStorage.setItem(CHAVE_RECENTES, JSON.stringify([slug, ...lerRecentes().filter(s => s !== slug)].slice(0, 6))); } catch { /* sem armazenamento */ }
}
