import { flushSync } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Hourglass, Sparkles } from 'lucide-react';
import { type Curso, caminhoCurso, categoriaPorId, disponivel, estiloCurso } from './cursos.ts';

/**
 * Navega para um curso usando a View Transitions API quando o navegador oferece:
 * a capa do card "vira" a capa da página do curso. Sem suporte, navega normalmente.
 */
export function useAbrirCurso() {
  const nav = useNavigate();
  return (e: React.MouseEvent<HTMLAnchorElement>, c: Curso) => {
    const doc = document as Document & { startViewTransition?: (f: () => void) => unknown };
    if (!doc.startViewTransition || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    const capa = e.currentTarget.querySelector<HTMLElement>('.curso-capa');
    if (capa && !disponivel(c)) capa.style.viewTransitionName = 'capa-curso';
    doc.startViewTransition(() => flushSync(() => nav(caminhoCurso(c))));
  };
}

/** Capa gerada a partir da identidade do curso (matiz + padrão da categoria). */
export function CapaCurso({ curso, grande, children }: { curso: Curso; grande?: boolean; children?: React.ReactNode }) {
  const cat = categoriaPorId(curso.categoria);
  const I = curso.icone;
  return (
    <div className={`curso-capa padrao-${cat.padrao} ${grande ? 'grande' : ''} ${curso.slug === 'cmt-6ano' ? 'capa-cmt' : ''}`} style={estiloCurso(curso)}>
      <span className="curso-icone"><I size={grande ? 34 : 24} strokeWidth={1.7} /></span>
      {children}
    </div>
  );
}

export function SeloStatus({ curso }: { curso: Curso }) {
  return disponivel(curso)
    ? <span className="status-curso disponivel"><Sparkles size={12} />Disponível</span>
    : <span className="status-curso preparo"><Hourglass size={12} />Em preparação</span>;
}

export function CardCurso({ curso, compacto }: { curso: Curso; compacto?: boolean }) {
  const abrir = useAbrirCurso();
  const cat = categoriaPorId(curso.categoria);
  return (
    <Link to={caminhoCurso(curso)} className={`curso-card ${compacto ? 'compacto' : ''} ${disponivel(curso) ? 'com-conteudo' : ''}`} style={estiloCurso(curso)} onClick={e => abrir(e, curso)}>
      <CapaCurso curso={curso}><SeloStatus curso={curso} /></CapaCurso>
      <div className="curso-corpo">
        <span className="curso-cat">{cat.nome}</span>
        <h3>{curso.titulo}</h3>
        {!compacto && <p>{curso.subtitulo}</p>}
        <div className="curso-rodape">
          {curso.numeros ? <span className="curso-numeros">{curso.numeros.slice(0, 2).map(n => <span key={n.rotulo}><strong className="numero">{n.valor}</strong> {n.rotulo}</span>)}</span>
            : <span className="mini suave">Conteúdo em preparação</span>}
          <span className="curso-seta" aria-hidden>{disponivel(curso) ? <ArrowRight size={17} /> : <ArrowUpRight size={17} />}</span>
        </div>
      </div>
    </Link>
  );
}
