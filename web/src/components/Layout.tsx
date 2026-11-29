import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, BookMarked, ClipboardList, FolderOpen, Home, LayoutList, LogOut, Menu, Moon, Repeat, Search, Settings, Star, Sun, SunMoon } from 'lucide-react';
import { useApp } from '../store.tsx';
import { get, post } from '../api.ts';
import { normalizar } from '../../../shared/filters.ts';
import { Modal } from './ui.tsx';

export function Selo({ tamanho = 20 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 2.8 19 5.8v5.4c0 4.6-3 8-7 9.9-4-1.9-7-5.3-7-9.9V5.8z" fill="none" stroke="#d4a64a" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="m8.6 12 2.4 2.4 4.6-5" fill="none" stroke="#f6f3ec" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const NAV = [
  { sec: 'Estudar', itens: [
    { to: '/', rotulo: 'Painel', icone: Home, fim: true },
    { to: '/questoes', rotulo: 'Banco de questões', icone: LayoutList },
    { to: '/simulados', rotulo: 'Simulados', icone: ClipboardList },
    { to: '/revisao', rotulo: 'Caderno de erros', icone: Repeat, contador: true },
    { to: '/favoritas', rotulo: 'Favoritas', icone: Star },
  ] },
  { sec: 'Acompanhar', itens: [
    { to: '/desempenho', rotulo: 'Desempenho', icone: BarChart3 },
    { to: '/biblioteca', rotulo: 'Biblioteca', icone: FolderOpen },
  ] },
];

function PaletaBusca({ aberta, fechar }: { aberta: boolean; fechar: () => void }) {
  const { questoes } = useApp();
  const nav = useNavigate();
  const [termo, setTermo] = useState('');
  const [ativo, setAtivo] = useState(0);
  const [arquivos, setArquivos] = useState<any[]>([]);
  useEffect(() => { if (aberta) { setTermo(''); setAtivo(0); get('/api/biblioteca').then((d: any) => setArquivos(d.arquivos ?? [])).catch(() => {}); } }, [aberta]);
  const paginas = [
    { t: 'Painel', u: '/' }, { t: 'Banco de questões', u: '/questoes' }, { t: 'Novo simulado', u: '/simulados/novo' }, { t: 'Simulados', u: '/simulados' },
    { t: 'Caderno de erros', u: '/revisao' }, { t: 'Favoritas', u: '/favoritas' }, { t: 'Desempenho', u: '/desempenho' }, { t: 'Biblioteca', u: '/biblioteca' }, { t: 'Configurações', u: '/configuracoes' },
  ];
  const res = useMemo(() => {
    const n = normalizar(termo.trim());
    if (!n) return paginas.map(p => ({ tipo: 'Página', titulo: p.t, sub: '', u: p.u }));
    const ts = n.split(/\s+/);
    const pg = paginas.filter(p => normalizar(p.t).includes(n)).map(p => ({ tipo: 'Página', titulo: p.t, sub: '', u: p.u }));
    const qs = questoes.filter(q => { const s = normalizar(`${q.id} ${q.assunto} ${q.enunciado}`); return ts.every(t => s.includes(t)); }).slice(0, 8)
      .map(q => ({ tipo: q.origem === 'real' ? 'Questão real' : 'Questão inédita', titulo: `${q.id} · ${q.assunto}`, sub: q.enunciado.slice(0, 90), u: `/questoes/${q.id}` }));
    const ar = arquivos.filter(a => ts.every(t => normalizar(`${a.titulo} ${a.descricao ?? ''}`).includes(t))).slice(0, 5)
      .map(a => ({ tipo: 'Arquivo', titulo: a.titulo, sub: a.descricao ?? '', u: `/biblioteca?arquivo=${a.id}` }));
    return [...pg, ...qs, ...ar];
  }, [termo, questoes, arquivos]);
  const ir = (u: string) => { fechar(); nav(u); };
  if (!aberta) return null;
  return (
    <div className="modal-fundo" onMouseDown={e => e.target === e.currentTarget && fechar()}>
      <div className="modal paleta" role="dialog" aria-label="Busca global">
        <input autoFocus className="entrada" placeholder="Buscar questões, páginas ou arquivos…" value={termo} aria-label="Buscar"
          onChange={e => { setTermo(e.target.value); setAtivo(0); }}
          onKeyDown={e => {
            if (e.key === 'Escape') fechar();
            if (e.key === 'ArrowDown') { e.preventDefault(); setAtivo(a => Math.min(a + 1, res.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setAtivo(a => Math.max(a - 1, 0)); }
            if (e.key === 'Enter' && res[ativo]) ir(res[ativo].u);
          }} />
        <div className="paleta-res" role="listbox">
          {res.length === 0 && <p className="suave pequeno" style={{ padding: 12 }}>Nada encontrado para “{termo}”.</p>}
          {res.map((r, i) => (
            <div key={r.u + i} role="option" aria-selected={i === ativo} className={`paleta-item ${i === ativo ? 'ativo' : ''}`} onMouseEnter={() => setAtivo(i)} onClick={() => ir(r.u)}>
              <span className="etiqueta" style={{ minWidth: 96, justifyContent: 'center' }}>{r.tipo}</span>
              <div style={{ minWidth: 0 }}><div style={{ fontWeight: 650, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.titulo}</div>{r.sub && <div className="mini suave" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.sub}</div>}</div>
            </div>
          ))}
        </div>
        <div className="mini suave linha" style={{ padding: '10px 16px', borderTop: '1px solid var(--linha)' }}><span className="kbd">↑↓</span> navegar <span className="kbd">Enter</span> abrir <span className="kbd">Esc</span> fechar</div>
      </div>
    </div>
  );
}

export function Atalhos({ aberto, fechar }: { aberto: boolean; fechar: () => void }) {
  const l = [['Ctrl + K', 'Busca global'], ['?', 'Mostrar atalhos'], ['1–5 ou A–E', 'Escolher alternativa'], ['← / →', 'Questão anterior / próxima'], ['Enter', 'Responder / confirmar'], ['M', 'Marcar para revisar (simulado)'], ['F', 'Favoritar questão']];
  return <Modal titulo="Atalhos de teclado" aberto={aberto} onFechar={fechar}><table className="tabela"><tbody>{l.map(([k, d]) => <tr key={k}><td><span className="kbd">{k}</span></td><td>{d}</td></tr>)}</tbody></table></Modal>;
}

export function Layout({ children }: { children: ReactNode }) {
  const { usuario, setUsuario, progresso, tema, setTema } = useApp();
  const [menu, setMenu] = useState(false);
  const [busca, setBusca] = useState(false);
  const [atalhos, setAtalhos] = useState(false);
  const [rolado, setRolado] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();
  useEffect(() => { setMenu(false); window.scrollTo(0, 0); }, [loc.pathname]);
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
  const sair = async () => { await post('/api/auth/sair').catch(() => {}); setUsuario(null); nav('/'); };
  const proxTema = tema === 'auto' ? 'claro' : tema === 'claro' ? 'escuro' : 'auto';
  const IconeTema = tema === 'auto' ? SunMoon : tema === 'claro' ? Sun : Moon;
  return (
    <div className="app">
      <a href="#conteudo" className="pular">Pular para o conteúdo</a>
      {menu && <div className="veu" onClick={() => setMenu(false)} />}
      <aside className={`lateral ${menu ? 'aberta' : ''}`} aria-label="Navegação principal">
        <Link to="/" className="marca"><span className="marca-selo"><Selo /></span><span><div className="marca-nome">Sentinela</div><div className="marca-sub">PREPARAÇÃO CMT · 6º ANO</div></span></Link>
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
            <div style={{ minWidth: 0, flex: 1 }}><div style={{ fontWeight: 700, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis' }}>{usuario?.nome}</div><div className="mini suave" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{usuario?.usuario}</div></div>
            <button className="btn btn-fantasma btn-icone" onClick={sair} title="Sair" aria-label="Sair"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>
      <div className="principal">
        <header className={`topo ${rolado ? 'rolado' : ''}`}>
          <button className="btn btn-fantasma btn-icone menu-movel" onClick={() => setMenu(true)} aria-label="Abrir menu"><Menu size={20} /></button>
          <button className="busca-btn" onClick={() => setBusca(true)}><Search size={16} /><span style={{ flex: 1 }}>Buscar questões, arquivos…</span><span className="kbd">Ctrl K</span></button>
          <div style={{ flex: 1 }} />
          <button className="btn btn-fantasma btn-icone" onClick={() => setTema(proxTema)} title={`Tema: ${tema} (clique para ${proxTema})`} aria-label="Alternar tema"><IconeTema size={18} /></button>
          <Link to="/simulados/novo" className="btn btn-primario btn-p"><BookMarked size={15} /><span className="rotulo-botao">Novo simulado</span></Link>
        </header>
        <main id="conteudo" className="conteudo" key={loc.pathname}>{children}</main>
      </div>
      <PaletaBusca aberta={busca} fechar={() => setBusca(false)} />
      <Atalhos aberto={atalhos} fechar={() => setAtalhos(false)} />
    </div>
  );
}
