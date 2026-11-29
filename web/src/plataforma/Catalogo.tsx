import { useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Clock3, LayoutGrid, Search, SearchX, X } from 'lucide-react';
import { useApp } from '../store.tsx';
import { normalizar } from '../../../shared/filters.ts';
import { Vazio, plural } from '../components/ui.tsx';
import { CATEGORIAS, CURSOS, MODULOS_PADRAO, type Curso, caminhoCurso, categoriaPorId, cursoPorSlug, disponivel, estiloCurso, lerRecentes } from './cursos.ts';
import { CapaCurso, CardCurso, SeloStatus, useAbrirCurso } from './componentes.tsx';

function combina(c: Curso, termo: string) {
  if (!termo) return true;
  const alvo = normalizar([c.titulo, c.subtitulo, c.descricao, categoriaPorId(c.categoria).nome, ...(c.termos ?? [])].join(' '));
  return normalizar(termo).split(/\s+/).every(t => alvo.includes(t));
}

function Destaque({ curso }: { curso: Curso }) {
  const abrir = useAbrirCurso();
  const cat = categoriaPorId(curso.categoria);
  return (
    <Link to={caminhoCurso(curso)} className="destaque-curso" style={estiloCurso(curso)} onClick={e => abrir(e, curso)}>
      <CapaCurso curso={curso} grande><SeloStatus curso={curso} /></CapaCurso>
      <div className="destaque-corpo">
        <span className="curso-cat">{cat.nome} · {curso.subtitulo}</span>
        <h2>{curso.titulo}</h2>
        <p>{curso.descricao}</p>
        {curso.numeros && <div className="destaque-numeros">{curso.numeros.map(n => <div key={n.rotulo}><span className="numero">{n.valor}</span><span className="mini suave">{n.rotulo}</span></div>)}</div>}
        <div className="destaque-modulos">{MODULOS_PADRAO.map(m => <span key={m.id} className="etiqueta">{m.nome}</span>)}</div>
        <span className="btn btn-latao btn-g destaque-cta">Acessar curso<ArrowRight size={18} /></span>
      </div>
    </Link>
  );
}

export default function Catalogo() {
  const { usuario } = useApp();
  const [sp, setSp] = useSearchParams();
  const area = sp.get('area') ?? '';
  const termo = sp.get('q') ?? '';
  const ancora = useRef<HTMLDivElement>(null);
  const atualizar = (k: 'area' | 'q', v: string) => setSp(p => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });
  const escolherArea = (id: string) => {
    atualizar('area', id === area ? '' : id);
    const y = (ancora.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 70;
    if (window.scrollY > y) window.scrollTo({ top: y, behavior: 'smooth' });
  };

  const resultados = useMemo(() => CURSOS.filter(c => combina(c, termo) && (!area || c.categoria === area)), [termo, area]);
  const recentes = useMemo(() => lerRecentes().map(cursoPorSlug).filter(Boolean) as Curso[], []);
  const destaques = CURSOS.filter(disponivel);
  const contagem = (id: string) => CURSOS.filter(c => c.categoria === id && combina(c, termo)).length;
  const filtrando = !!termo || !!area;
  const primeiro = usuario?.nome.split(' ')[0];

  return (
    <>
      <section className="cartao noite cat-heroi">
        <div className="cat-mosaico" aria-hidden>{CATEGORIAS.map((c, i) => <span key={c.id} style={{ '--i': i } as React.CSSProperties}><c.icone size={22} strokeWidth={1.6} /></span>)}</div>
        <span className="sobretitulo">Catálogo de cursos</span>
        <h1>O que você quer <em>estudar hoje</em>, {primeiro}?</h1>
        <p>Cursos para concursos, exames de admissão, formação técnica e muito mais. Cada curso tem seu próprio ambiente, com questões, simulados e acompanhamento de desempenho.</p>
        <div className="cat-busca">
          <Search size={20} />
          <input type="search" enterKeyHint="search" placeholder="Buscar cursos, concursos, áreas…" value={termo} onChange={e => atualizar('q', e.target.value)} aria-label="Buscar cursos" />
          {termo && <button className="btn btn-fantasma btn-icone btn-p" onClick={() => atualizar('q', '')} aria-label="Limpar busca"><X size={16} /></button>}
        </div>
        <div className="cat-numeros">
          <div><span className="numero">{CURSOS.length}</span><span>cursos no catálogo</span></div>
          <div><span className="numero">{CATEGORIAS.length}</span><span>áreas de estudo</span></div>
          <div><span className="numero">{destaques.length}</span><span>{destaques.length === 1 ? 'curso completo disponível' : 'cursos completos disponíveis'}</span></div>
        </div>
      </section>

      {!filtrando && recentes.length > 0 && (
        <section>
          <div className="secao-titulo"><h2 className="linha" style={{ gap: 10 }}><Clock3 size={20} color="var(--latao)" />Vistos recentemente</h2></div>
          <div className="trilho trilho-cursos">{recentes.map(c => <CardCurso key={c.slug} curso={c} compacto />)}</div>
        </section>
      )}

      {!filtrando && (
        <section>
          <div className="secao-titulo"><h2>Disponível agora</h2><span className="mini suave">{plural(destaques.length, 'curso completo', 'cursos completos')}</span></div>
          <div className="coluna" style={{ gap: 16 }}>{destaques.map(c => <Destaque key={c.slug} curso={c} />)}</div>
        </section>
      )}

      <div ref={ancora} />
      <nav className="cat-areas" aria-label="Áreas de estudo">
        <div className="chips cat-areas-trilho">
          <button className="chip" aria-pressed={!area} onClick={() => escolherArea('')}><LayoutGrid size={14} />Todas <span className="cat-n">{CURSOS.filter(c => combina(c, termo)).length}</span></button>
          {CATEGORIAS.map(c => <button key={c.id} className="chip" aria-pressed={area === c.id} onClick={() => escolherArea(c.id)}><c.icone size={14} />{c.nome} <span className="cat-n">{contagem(c.id)}</span></button>)}
        </div>
      </nav>

      {resultados.length === 0 ? (
        <div className="cartao" style={{ marginTop: 8 }}>
          <Vazio icone={<SearchX />} titulo="Nenhum curso encontrado" acao={<button className="btn btn-sec" onClick={() => setSp(new URLSearchParams(), { replace: true })}>Ver todos os cursos</button>}>
            {termo ? <>Nada corresponde a “{termo}”{area ? ` em ${categoriaPorId(area).nome}` : ''}. Tente outra palavra ou outra área.</> : 'Não há cursos nesta área ainda.'}
          </Vazio>
        </div>
      ) : (
        CATEGORIAS.filter(cat => resultados.some(c => c.categoria === cat.id)).map(cat => {
          const lista = resultados.filter(c => c.categoria === cat.id);
          return (
            <section key={cat.id} className="cat-secao" aria-labelledby={`area-${cat.id}`}>
              <header className="cat-secao-cab">
                <span className="icone-caixa"><cat.icone size={19} /></span>
                <div style={{ minWidth: 0 }}><h2 id={`area-${cat.id}`}>{cat.nome}</h2><p>{cat.descricao}</p></div>
                <span className="mini suave cat-secao-n">{plural(lista.length, 'curso')}</span>
              </header>
              <div className="grade-cursos">{lista.map(c => <CardCurso key={c.slug} curso={c} />)}</div>
            </section>
          );
        })
      )}
    </>
  );
}
