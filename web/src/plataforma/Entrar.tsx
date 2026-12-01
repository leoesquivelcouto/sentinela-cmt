import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, MailCheck } from 'lucide-react';
import { useApp } from '../store.tsx';
import { post } from '../api.ts';
import { Emblema } from '../components/ui.tsx';
import { CATEGORIAS, CURSOS, disponivel } from './cursos.ts';

type Modo = 'entrar' | 'cadastrar' | 'recuperar';

export default function Entrar() {
  const { setUsuario } = useApp();
  const [modo, setModo] = useState<Modo>('entrar');
  const [email, setEmail] = useState('');
  const [nome, setNome] = useState('');
  const [senha, setSenha] = useState('');
  const [ver, setVer] = useState(false);
  const [erro, setErro] = useState<string[]>([]);
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);
  const trocar = (m: Modo) => { setModo(m); setErro([]); setAviso(''); };
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault(); setErro([]); setAviso(''); setEnviando(true);
    try {
      if (modo === 'recuperar') {
        await post('/api/auth/recuperar', { email });
        setAviso('Se existir uma conta com esse e-mail, você vai receber um link para criar uma nova senha. Confira também a caixa de spam.');
      } else {
        const r = modo === 'entrar' ? await post('/api/auth/login', { email, senha }) : await post('/api/auth/cadastro', { email, nome, senha });
        setUsuario(r.usuario);
      }
    } catch (e: any) { setErro([e.message, ...(e.detalhes ?? [])]); }
    finally { setEnviando(false); }
  };
  return (
    <div className="entrada-pagina">
      <section className="entrada-arte">
        <div className="linha"><span className="marca-selo"><Emblema tamanho={22} /></span><span><div className="marca-nome" style={{ color: '#fffaf0' }}>Sentinela</div><div className="marca-sub">PLATAFORMA DE ESTUDOS</div></span></div>
        <div>
          <span className="sobretitulo">Concursos · exames de admissão · formação</span>
          <h1>Um lugar para estudar <em>tudo o que importa.</em></h1>
          <p className="lead">Cursos organizados por área, cada um com banco de questões, simulados, materiais e acompanhamento do seu desempenho. Já completos: Colégio Militar Tiradentes (1.260 questões), SEEDF · Professor e Pedagogo (1.980 questões) e PRF · Agente Administrativo (720 questões).</p>
        </div>
        <div className="entrada-numeros">
          {[[String(CURSOS.length), 'cursos no catálogo'], [String(CATEGORIAS.length), 'áreas de estudo'], [String(CURSOS.filter(disponivel).length), CURSOS.filter(disponivel).length === 1 ? 'curso completo' : 'cursos completos'], ['3.960', 'questões publicadas']].map(([n, r]) => <div key={r}><div className="numero">{n}</div><div className="mini">{r}</div></div>)}
        </div>
      </section>
      <section className="entrada-form">
        <form className="cartao" onSubmit={enviar} noValidate>
          {modo !== 'recuperar' ? (
            <div className="segmentado abas-entrar" role="tablist" aria-label="Acesso">
              <button type="button" role="tab" aria-selected={modo === 'entrar'} aria-pressed={modo === 'entrar'} onClick={() => trocar('entrar')}>Entrar</button>
              <button type="button" role="tab" aria-selected={modo === 'cadastrar'} aria-pressed={modo === 'cadastrar'} onClick={() => trocar('cadastrar')}>Criar conta</button>
            </div>
          ) : <span className="icone-caixa" style={{ marginBottom: 14, width: 46, height: 46, borderRadius: 14 }}><MailCheck size={22} /></span>}
          <h2 style={{ marginBottom: 6 }}>{modo === 'entrar' ? 'Bem-vindo de volta' : modo === 'cadastrar' ? 'Crie sua conta' : 'Recuperar senha'}</h2>
          <p className="suave pequeno" style={{ margin: 0 }}>{modo === 'entrar' ? 'Seu progresso fica salvo na sua conta e aparece em qualquer aparelho.' : modo === 'cadastrar' ? 'Uma conta dá acesso a todos os cursos, com progresso separado em cada um.' : 'Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.'}</p>
          <div className="coluna" style={{ gap: 16, marginTop: 22 }}>
            {modo === 'cadastrar' && <div className="campo"><label htmlFor="nome">Nome</label><input id="nome" className="entrada" value={nome} onChange={e => setNome(e.target.value)} autoComplete="name" required maxLength={60} placeholder="Como quer ser chamado" /></div>}
            <div className="campo"><label htmlFor="email">E-mail</label><input id="email" type="email" inputMode="email" className="entrada" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required maxLength={120} autoCapitalize="none" spellCheck={false} placeholder="voce@exemplo.com" /></div>
            {modo !== 'recuperar' && (
              <div className="campo">
                <div className="linha entre"><label htmlFor="senha">Senha</label>{modo === 'entrar' && <button type="button" className="btn btn-fantasma btn-p" style={{ minHeight: 0, padding: '2px 6px', margin: '-4px -6px' }} onClick={() => trocar('recuperar')}>Esqueci minha senha</button>}</div>
                <div className="campo-senha">
                  <input id="senha" type={ver ? 'text' : 'password'} className="entrada" value={senha} onChange={e => setSenha(e.target.value)} autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} required minLength={modo === 'cadastrar' ? 8 : 1} />
                  <button type="button" className="btn btn-fantasma btn-icone btn-p" onClick={() => setVer(v => !v)} aria-pressed={ver} aria-label="Mostrar caracteres digitados">{ver ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                </div>
                {modo === 'cadastrar' && <span className="ajuda">Pelo menos 8 caracteres.</span>}
              </div>
            )}
            {erro.length > 0 && <div className="feedback nok" role="alert" style={{ marginTop: 0 }}><div className="corpo pequeno">{erro.map((e, i) => <div key={i}>{e}</div>)}</div></div>}
            {aviso && <div className="feedback ok" role="status" style={{ marginTop: 0 }}><div className="corpo pequeno">{aviso}</div></div>}
            <button className="btn btn-primario btn-g btn-bloco" disabled={enviando}>{enviando ? 'Aguarde…' : modo === 'entrar' ? <>Entrar<ArrowRight size={18} /></> : modo === 'cadastrar' ? 'Criar conta' : 'Enviar link'}</button>
            <button type="button" className="btn btn-fantasma" onClick={() => trocar(modo === 'entrar' ? 'cadastrar' : 'entrar')}>
              {modo === 'entrar' ? 'Primeira vez aqui? Criar conta' : 'Já tenho conta'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
