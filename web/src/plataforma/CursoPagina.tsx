import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BarChart3, ChevronRight, ClipboardList, FolderOpen, LayoutList, Lock, Repeat, SearchX } from 'lucide-react';
import { Vazio } from '../components/ui.tsx';
import { CURSOS, MODULOS_PADRAO, caminhoCurso, categoriaPorId, cursoPorSlug, disponivel, estiloCurso, registrarAcesso } from './cursos.ts';
import { CapaCurso, CardCurso, SeloStatus } from './componentes.tsx';

const ICONES = { questoes: LayoutList, simulados: ClipboardList, materiais: FolderOpen, revisao: Repeat, desempenho: BarChart3 } as const;

/** Ambiente de um curso que ainda não tem conteúdo publicado. */
export default function CursoPagina() {
  const { slug = '' } = useParams();
  const curso = cursoPorSlug(slug);
  useEffect(() => { if (curso) registrarAcesso(curso.slug); }, [curso]);
  if (!curso) return <div className="cartao" style={{ marginTop: 24 }}><Vazio icone={<SearchX />} titulo="Curso não encontrado" acao={<Link to="/" className="btn btn-primario">Ver todos os cursos</Link>}>O endereço “{slug}” não corresponde a nenhum curso do catálogo.</Vazio></div>;
  const cat = categoriaPorId(curso.categoria);
  const mesmaArea = CURSOS.filter(c => c.categoria === curso.categoria && c.slug !== curso.slug);
  const disponiveis = CURSOS.filter(disponivel);
  return (
    <div style={estiloCurso(curso)} className="curso-ambiente">
      <nav className="trilha" aria-label="Você está em">
        <Link to="/">Cursos</Link><ChevronRight size={14} /><Link to={`/?area=${cat.id}`}>{cat.nome}</Link><ChevronRight size={14} /><span aria-current="page">{curso.titulo}</span>
      </nav>

      <section className="curso-heroi">
        <CapaCurso curso={curso} grande />
        <div className="curso-heroi-corpo">
          <div className="linha" style={{ gap: 8 }}><SeloStatus curso={curso} /><span className="curso-cat">{cat.nome}</span></div>
          <h1>{curso.titulo}</h1>
          <p className="curso-sub">{curso.subtitulo}</p>
          <p>{curso.descricao}</p>
        </div>
      </section>

      <div className="secao-titulo"><h2>Ambiente do curso</h2><span className="mini suave">estrutura pronta, conteúdo em preparação</span></div>
      <div className="modulos-curso">
        {MODULOS_PADRAO.map(m => {
          const I = ICONES[m.id];
          return (
            <div key={m.id} className="modulo-vazio" aria-disabled="true">
              <span className="modulo-icone"><I size={20} /></span>
              <div><strong>{m.nome}</strong><p>{m.descricao}</p></div>
              <span className="modulo-estado"><Lock size={12} />Sem conteúdo ainda</span>
            </div>
          );
        })}
      </div>

      <section className="cartao curso-aviso">
        <div>
          <h3>Este curso ainda não tem conteúdo publicado</h3>
          <p>O espaço do curso já está criado. Questões, simulados, provas e materiais serão publicados aqui à medida que forem preparados e revisados, com o mesmo padrão do curso do Colégio Militar Tiradentes. Seu progresso neste curso ficará separado do progresso nos demais.</p>
        </div>
        <div className="linha">
          <Link to="/" className="btn btn-sec"><ArrowLeft size={16} />Explorar o catálogo</Link>
          {disponiveis[0] && <Link to={caminhoCurso(disponiveis[0])} className="btn btn-primario">Estudar {disponiveis[0].titulo.split(' · ')[0]}</Link>}
        </div>
      </section>

      {mesmaArea.length > 0 && (
        <section>
          <div className="secao-titulo"><h2>Outros cursos em {cat.nome}</h2><Link to={`/?area=${cat.id}`} className="mini" style={{ fontWeight: 700 }}>Ver a área</Link></div>
          <div className="trilho trilho-cursos">{mesmaArea.map(c => <CardCurso key={c.slug} curso={c} compacto />)}</div>
        </section>
      )}
    </div>
  );
}
