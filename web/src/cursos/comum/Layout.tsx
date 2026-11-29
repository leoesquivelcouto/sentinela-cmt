import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { NavLink, Link, useNavigate, LinkPlataforma, useCaminhoCurso, useNavigatePlataforma } from '../../plataforma/navegacao.tsx';
import { BarChart3, ChevronLeft, ClipboardList, LayoutGrid, Command, FolderOpen, Home, Keyboard, LayoutList, LogOut, Moon, MoreHorizontal, Plus, Repeat, Search, Settings, Star, Sun, SunMoon } from 'lucide-react';
import { useApp } from '../../store.tsx';
import { get, post } from '../../api.ts';
import { normalizar } from '../../../../shared/filters.ts';
import { Emblema, Modal, useMovel } from '../../components/ui.tsx';
import { useCurso, type ConfigCurso } from '../../plataforma/configCurso.tsx';

/** Mantido para compatibilidade: emblema da marca. */
export function Selo({ tamanho = 20 }: { tamanho?: number }) { return <Emblema tamanho={tamanho} />; }

const navDe = (c: ConfigCurso) => [
  { sec: 'Estudar', itens: [
    { to: '/', rotulo: 'Início', icone: Home, fim: true },
    { to: '/questoes', rotulo: 'Banco de questões', icone: LayoutList },
    { to: '/simulados', rotulo: 'Simulados', icone: ClipboardList },
    { to: '/revisao', rotulo: 'Caderno de erros', icone: Repeat, contador: true },
    { to: '/favoritas', rotulo: 'Favoritas', icone: Star },
  ] },
  { sec: 'Acompanhar', itens: [
    ...(c.extras ?? []).map(e => ({ to: e.to, rotulo: e.rotulo, icone: e.icone })),
    { to: '/desempenho', rotulo: 'Desempenho', icone: BarChart3 },
    { to: '/biblioteca', rotulo: 'Biblioteca', icone: FolderOpen },
  ] },
];

const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

const paginasDe = (c: ConfigCurso) => [
  { t: 'Início', u: '/' }, { t: 'Banco de questões', u: '/questoes' }, { t: 'Novo simulado', u: '/simulados/novo' }, { t: 'Simulados', u: '/simulados' },
  { t: 'Caderno de erros', u: '/revisao' }, { t: 'Favoritas', u: '/favoritas' }, ...(c.extras ?? []).map(e => ({ t: e.rotulo, u: e.to })),
  { t: 'Desempenho', u: '/desempenho' }, { t: 'Biblioteca', u: '/biblioteca' }, { t: 'Configurações', u: '/configuracoes' },
];

function PaletaBusca({ aberta, fechar }: { aberta: boolean; fechar: () => void }) {
  const { questoes } = useApp();
  const PAGINAS = paginasDe(useCurso());
  const nav = useNavigate();
  const [termo, setTermo] = useState('');
  const [ativo, setAtivo] = useState(0);
  const [arquivos, setArquivos] = useState<any[]>([]);
  useEffect(() => { if (aberta) { setTermo(''); setAtivo(0); get('/api/biblioteca').then((d: any) => setArquivos(d.arquivos ?? [])).catch(() => {}); } }, [aberta]);
  const res = useMemo(() => {
    const n = normalizar(termo.trim());
    if (!n) return PAGINAS.map(p => ({ tipo: 'Página', titulo: p.t, sub: '', u: p.u }));
    const ts = n.split(/\s+/);
    const pg = PAGINAS.filter(p => normalizar(p.t).includes(n)).map(p => ({ tipo: 'Página', titulo: p.t, sub: '', u: p.u }));
    const qs = questoes.filter(q => { const s = normalizar(`${q.id} ${q.assunto} ${q.enunciado}`); return ts.every(t => s.includes(t)); }).slice(0, 8)
      .map(q => ({ tipo: q.origem === 'real' ? 'Questão real' : 'Questão inédita', titulo: `${q.id} · ${q.assunto}`, sub: q.enunciado.slice(0, 90), u: `/questoes/${q.id}` }));
    const ar = arquivos.filter(a => ts.every(t => normalizar(`${a.titulo} ${a.descricao ?? ''}`).includes(t))).slice(0, 5)
      .map(a => ({ tipo: 'Arquivo', titulo: a.titulo, sub: a.descricao ?? '', u: `/biblioteca?arquivo=${a.id}` }));
    return [...pg, ...qs, ...ar];
  }, [termo, questoes, arquivos]);
  const ir = (u: string) => { fechar(); nav(u); };
  useEffect(() => {
    if (!aberta) return;
    const rolagem = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = rolagem; };
  }, [aberta]);
  if (!aberta) return null;
  return (
    <div className="modal-fundo" onMouseDown={e => e.target === e.currentTarget && fechar()}>
      <div className="modal paleta" role="dialog" aria-label="Busca global">
        <div className="paleta-busca">
          <Search size={19} />
          <input autoFocus className="entrada" placeholder="Buscar questões, páginas ou arquivos…" value={termo} aria-label="Buscar" enterKeyHint="go"
            onChange={e => { setTermo(e.target.value); setAtivo(0); }}
            onKeyDown={e => {
              if (e.key === 'Escape') fechar();
              if (e.key === 'ArrowDown') { e.preventDefault(); setAtivo(a => Math.min(a + 1, res.length - 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setAtivo(a => Math.max(a - 1, 0)); }
              if (e.key === 'Enter' && res[ativo]) ir(res[ativo].u);
            }} />
          <button className="btn btn-fantasma btn-p" onClick={fechar}>Fechar</button>
        </div>
        <div className="paleta-res" role="listbox">
          {res.length === 0 && <p className="suave pequeno" style={{ padding: 12 }}>Nada encontrado para “{termo}”.</p>}
          {res.map((r, i) => (
            <div key={r.u + i} role="option" aria-selected={i === ativo} className={`paleta-item ${i === ativo ? 'ativo' : ''}`} onMouseEnter={() => setAtivo(i)} onClick={() => ir(r.u)}>
              <span className={`etiqueta ${r.tipo === 'Página' ? '' : r.tipo === 'Arquivo' ? 'ok' : 'latao'}`}>{r.tipo}</span>
              <div style={{ minWidth: 0 }}><div style={{ fontWeight: 650, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.titulo}</div>{r.sub && <div className="mini suave" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.sub}</div>}</div>
            </div>
          ))}
        </div>
        <div className="mini suave linha paleta-dicas" style={{ padding: '10px 16px', borderTop: '1px solid var(--linha)' }}><span className="kbd">↑↓</span> navegar <span className="kbd">Enter</span> abrir <span className="kbd">Esc</span> fechar</div>
      </div>
    </div>
  );
}

export function Atalhos({ aberto, fechar }: { aberto: boolean; fechar: () => void }) {
  const l = [['Ctrl + K', 'Busca global'], ['?', 'Mostrar atalhos'], ['1–5 ou A–E', 'Escolher alternativa'], ['← / →', 'Questão anterior / próxima'], ['Enter', 'Responder / confirmar'], ['M', 'Marcar para revisar (simulado)'], ['F', 'Favoritar questão']];
  return <Modal titulo="Atalhos de teclado" aberto={aberto} onFechar={fechar}><table className="tabela"><tbody>{l.map(([k, d]) => <tr key={k}><td><span className="kbd">{k}</span></td><td>{d}</td></tr>)}</tbody></table></Modal>;
}

function SeletorTema() {
  const { tema, setTema } = useApp();
  return (
    <div className="segmentado" role="group" aria-label="Tema">
      {([['claro', 'Claro', Sun], ['escuro', 'Escuro', Moon], ['auto', 'Automático', SunMoon]] as const).map(([v, r, I]) => (
        <button key={v} type="button" aria-pressed={tema === v} onClick={() => setTema(v)}><I size={15} />{r}</button>
      ))}
    </div>
  );
}

/** Folha "Mais" do celular: o resto da navegação, tema, conta e sair. */
function MenuMais({ aberto, fechar, sair, atalhos }: { aberto: boolean; fechar: () => void; sair: () => void; atalhos: () => void }) {
  const { usuario } = useApp();
  const cfg = useCurso();
  const caminho = useCaminhoCurso();
  const itens = [
    ...(cfg.extras ?? []).map(e => ({ to: e.to, r: e.rotulo, i: e.icone })),
    { to: '/desempenho', r: 'Desempenho', i: BarChart3 }, { to: '/favoritas', r: 'Favoritas', i: Star }, { to: '/biblioteca', r: 'Biblioteca', i: FolderOpen },
    { to: '/simulados/novo', r: 'Novo simulado', i: Plus }, { to: '/configuracoes', r: 'Configurações', i: Settings },
  ];
  return (
    <Modal titulo="Menu" aberto={aberto} onFechar={fechar}>
      <div className="perfil-linha">
        <span className="avatar" aria-hidden>{usuario?.nome.slice(0, 1).toUpperCase()}</span>
        <div style={{ minWidth: 0, flex: 1 }}><div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis' }}>{usuario?.nome}</div><div className="mini" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{usuario?.usuario}</div></div>
        <button className="btn btn-fantasma btn-p" onClick={sair}><LogOut size={15} />Sair</button>
      </div>
      <nav className="menu-mais" aria-label="Mais páginas">
        {itens.map(x => <Link key={x.to} to={x.to} onClick={fechar} className={caminho === x.to ? 'ativo' : ''}><x.i size={22} />{x.r}</Link>)}
        <button type="button" onClick={() => { fechar(); atalhos(); }}><Keyboard size={22} />Atalhos</button>
        <LinkPlataforma to="/" onClick={fechar} style={{ gridColumn: '1 / -1', minHeight: 56, flexDirection: 'row' }}><LayoutGrid size={20} />Todos os cursos da plataforma</LinkPlataforma>
      </nav>
      <div className="rotulo" style={{ margin: '18px 0 8px' }}>Aparência</div>
      <SeletorTema />
    </Modal>
  );
}

function BarraAbas({ abrirMais, maisAberto }: { abrirMais: () => void; maisAberto: boolean }) {
  const { progresso } = useApp();
  const caminho = useCaminhoCurso();
  const extras = (useCurso().extras ?? []).map(e => e.to);
  const emMais = ['/desempenho', '/favoritas', '/biblioteca', '/configuracoes', ...extras].some(p => caminho.startsWith(p));
  const Aba = ({ to, rotulo, icone: I, fim, central, contador }: { to: string; rotulo: string; icone: typeof Home; fim?: boolean; central?: boolean; contador?: number }) => (
    <NavLink to={to} end={fim} className={({ isActive }) => `tab ${central ? 'tab-central' : ''} ${isActive ? 'ativo' : ''}`}>
      <span className="tab-icone"><I size={central ? 24 : 21} strokeWidth={central ? 2.1 : 2} /></span>{rotulo}
      {!!contador && <span className="contador" aria-label={`${contador} para revisar`}>{contador > 99 ? '99+' : contador}</span>}
    </NavLink>
  );
  return (
    <nav className="tabbar" aria-label="Navegação principal">
      <Aba to="/" rotulo="Início" icone={Home} fim />
      <Aba to="/questoes" rotulo="Questões" icone={LayoutList} />
      <Aba to="/simulados" rotulo="Simulados" icone={ClipboardList} central />
      <Aba to="/revisao" rotulo="Erros" icone={Repeat} contador={progresso.revisaoPendentes} />
      <button type="button" className={`tab ${emMais || maisAberto ? 'ativo' : ''}`} onClick={abrirMais} aria-haspopup="dialog" aria-expanded={maisAberto}>
        <span className="tab-icone"><MoreHorizontal size={21} /></span>Mais
      </button>
    </nav>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { usuario, setUsuario, progresso, tema, setTema } = useApp();
  const cfg = useCurso();
  const NAV = useMemo(() => navDe(cfg), [cfg]);
  const [mais, setMais] = useState(false);
  const [busca, setBusca] = useState(false);
  const [atalhos, setAtalhos] = useState(false);
  const [rolado, setRolado] = useState(false);
  const movel = useMovel();
  const loc = useLocation();
  const navPlataforma = useNavigatePlataforma();
  useEffect(() => { setMais(false); window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setBusca(true); }
      const t = e.target as HTMLElement;
      if (e.key === '?' && !t.closest('input, textarea, select')) setAtalhos(true);
    };
    const s = () => setRolado(window.scrollY > 4);
    window.addEventListener('keydown', k); window.addEventListener('scroll', s, { passive: true });
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('scroll', s); };
  }, []);
  const sair = async () => { await post('/api/auth/sair').catch(() => {}); setUsuario(null); navPlataforma('/'); };
  const proxTema = tema === 'auto' ? 'claro' : tema === 'claro' ? 'escuro' : 'auto';
  const IconeTema = tema === 'auto' ? SunMoon : tema === 'claro' ? Sun : Moon;
  return (
    <div className="app">
      <a href="#conteudo" className="pular">Pular para o conteúdo</a>
      {!movel && (
        <aside className="lateral" aria-label="Navegação principal">
          <Link to="/" className="marca"><span className="marca-selo"><Emblema tamanho={22} /></span><span><div className="marca-nome">Sentinela</div><div className="marca-sub">{cfg.marca}</div></span></Link>
          <LinkPlataforma to="/" className="nav-link voltar-catalogo"><ChevronLeft size={16} />Todos os cursos</LinkPlataforma>
          <Link to="/simulados/novo" className="btn btn-latao cta-lateral"><Plus size={17} />Novo simulado</Link>
          {NAV.map(s => (
            <nav key={s.sec} aria-label={s.sec}>
              <div className="nav-sec">{s.sec}</div>
              {s.itens.map(i => (
                <NavLink key={i.to} to={i.to} end={(i as any).fim} className={({ isActive }) => `nav-link ${isActive ? 'ativo' : ''}`}>
                  <i.icone size={18} />{i.rotulo}
                  {(i as any).contador && progresso.revisaoPendentes > 0 && <span className="contador" aria-label={`${progresso.revisaoPendentes} para revisar`}>{progresso.revisaoPendentes}</span>}
                </NavLink>
              ))}
            </nav>
          ))}
          <div className="lateral-rodape">
            <NavLink to="/configuracoes" className={({ isActive }) => `nav-link ${isActive ? 'ativo' : ''}`}><Settings size={18} />Configurações</NavLink>
            <div className="usuario-chip">
              <span className="avatar" aria-hidden>{usuario?.nome.slice(0, 1).toUpperCase()}</span>
              <div style={{ minWidth: 0, flex: 1 }}><div style={{ fontWeight: 700, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{usuario?.nome}</div><div className="mini" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{usuario?.usuario}</div></div>
              <button className="btn btn-fantasma btn-icone btn-p" onClick={sair} title="Sair" aria-label="Sair"><LogOut size={16} /></button>
            </div>
          </div>
        </aside>
      )}
      <div className="principal">
        <header className={`topo ${rolado ? 'rolado' : ''}`}>
          <Link to="/" className="topo-marca" aria-label="Sentinela, início"><span className="marca-selo"><Emblema tamanho={19} /></span><span className="marca-nome">Sentinela</span></Link>
          {movel && <div style={{ flex: 1 }} />}
          {movel && <LinkPlataforma to="/" className="btn btn-fantasma btn-icone" aria-label="Todos os cursos" title="Todos os cursos"><LayoutGrid size={19} /></LinkPlataforma>}
          <button className="busca-btn" onClick={() => setBusca(true)} aria-label="Abrir busca"><Search size={17} /><span style={{ flex: 1 }}>Buscar questões, provas, páginas…</span><span className="kbd">{MAC ? <><Command size={10} style={{ verticalAlign: -1 }} /> K</> : 'Ctrl K'}</span></button>
          {!movel && <div style={{ flex: 1 }} />}
          <button className="btn btn-fantasma btn-icone" onClick={() => setTema(proxTema)} title={`Tema: ${tema} (clique para ${proxTema})`} aria-label="Alternar tema"><IconeTema size={19} /></button>
          {!movel && <button className="btn btn-fantasma btn-icone" onClick={() => setAtalhos(true)} title="Atalhos de teclado (?)" aria-label="Atalhos de teclado"><Keyboard size={19} /></button>}
        </header>
        <main id="conteudo" className="conteudo" key={loc.pathname}>{children}</main>
      </div>
      {movel && <BarraAbas abrirMais={() => setMais(true)} maisAberto={mais} />}
      <MenuMais aberto={mais} fechar={() => setMais(false)} sair={sair} atalhos={() => setAtalhos(true)} />
      <PaletaBusca aberta={busca} fechar={() => setBusca(false)} />
      <Atalhos aberto={atalhos} fechar={() => setAtalhos(false)} />
    </div>
  );
}

export { SeletorTema };
