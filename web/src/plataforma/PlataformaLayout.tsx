import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutGrid, LogOut, Moon, Sun, SunMoon, UserRound } from 'lucide-react';
import { useApp } from '../store.tsx';
import { post } from '../api.ts';
import { Emblema, Modal } from '../components/ui.tsx';
import { CURSOS, disponivel } from './cursos.ts';

/** Moldura das páginas da plataforma (catálogo, página de curso, conta). Os cursos com conteúdo têm moldura própria. */
export function PlataformaLayout() {
  const { usuario, setUsuario, tema, setTema } = useApp();
  const [menu, setMenu] = useState(false);
  const [rolado, setRolado] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();
  useEffect(() => { setMenu(false); }, [loc.pathname]);
  useEffect(() => {
    const s = () => setRolado(window.scrollY > 4);
    s(); window.addEventListener('scroll', s, { passive: true });
    return () => window.removeEventListener('scroll', s);
  }, []);
  const sair = async () => { await post('/api/auth/sair').catch(() => {}); setUsuario(null); nav('/'); };
  const proxTema = tema === 'auto' ? 'claro' : tema === 'claro' ? 'escuro' : 'auto';
  const IconeTema = tema === 'auto' ? SunMoon : tema === 'claro' ? Sun : Moon;
  return (
    <div className="plat">
      <a href="#conteudo" className="pular">Pular para o conteúdo</a>
      <header className={`plat-topo ${rolado ? 'rolado' : ''}`}>
        <Link to="/" className="plat-marca" aria-label="Sentinela, catálogo de cursos">
          <span className="marca-selo"><Emblema tamanho={20} /></span>
          <span><span className="marca-nome">Sentinela</span><span className="plat-marca-sub">Plataforma de estudos</span></span>
        </Link>
        <nav className="plat-nav" aria-label="Plataforma">
          <NavLink to="/" end className={({ isActive }) => (isActive || loc.pathname.startsWith('/cursos') ? 'ativo' : '')}><LayoutGrid size={16} />Cursos</NavLink>
          <NavLink to="/conta" className={({ isActive }) => (isActive ? 'ativo' : '')}><UserRound size={16} />Minha conta</NavLink>
        </nav>
        <div style={{ flex: 1 }} />
        <button className="btn btn-fantasma btn-icone" onClick={() => setTema(proxTema)} title={`Tema: ${tema} (clique para ${proxTema})`} aria-label="Alternar tema"><IconeTema size={19} /></button>
        <button className="plat-avatar" onClick={() => setMenu(true)} aria-label="Menu da conta" aria-haspopup="dialog"><span className="avatar" aria-hidden>{usuario?.nome.slice(0, 1).toUpperCase()}</span></button>
      </header>
      <main id="conteudo" className="plat-conteudo conteudo" key={loc.pathname}><Outlet /></main>
      <footer className="plat-rodape">
        <span className="linha" style={{ gap: 8 }}><Emblema tamanho={16} /><strong>Sentinela</strong></span>
        <span className="mini suave">{CURSOS.length} cursos no catálogo · {CURSOS.filter(disponivel).length} {CURSOS.filter(disponivel).length === 1 ? 'disponível' : 'disponíveis'} · novos cursos são publicados aos poucos</span>
      </footer>
      <Modal titulo="Sua conta" aberto={menu} onFechar={() => setMenu(false)}>
        <div className="perfil-linha">
          <span className="avatar" aria-hidden>{usuario?.nome.slice(0, 1).toUpperCase()}</span>
          <div style={{ minWidth: 0, flex: 1 }}><div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis' }}>{usuario?.nome}</div><div className="mini" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{usuario?.usuario}</div></div>
        </div>
        <nav className="menu-mais" aria-label="Conta">
          <Link to="/" onClick={() => setMenu(false)}><LayoutGrid size={22} />Cursos</Link>
          <Link to="/conta" onClick={() => setMenu(false)}><UserRound size={22} />Minha conta</Link>
          <button type="button" onClick={sair}><LogOut size={22} />Sair</button>
        </nav>
        <div className="rotulo" style={{ margin: '18px 0 8px' }}>Aparência</div>
        <div className="segmentado" role="group" aria-label="Tema">
          {([['claro', 'Claro', Sun], ['escuro', 'Escuro', Moon], ['auto', 'Automático', SunMoon]] as const).map(([v, r, I]) => (
            <button key={v} type="button" aria-pressed={tema === v} onClick={() => setTema(v)}><I size={15} />{r}</button>
          ))}
        </div>
      </Modal>
    </div>
  );
}
