import { useState } from 'react';
import { useApp } from '../store.tsx';
import { post } from '../api.ts';
import { Selo } from '../components/Layout.tsx';

type Modo = 'entrar' | 'cadastrar' | 'recuperar';

export default function Entrar() {
  const { setUsuario } = useApp();
  const [modo, setModo] = useState<Modo>('entrar');
  const [email, setEmail] = useState('');
  const [nome, setNome] = useState('');
  const [senha, setSenha] = useState('');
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
  const titulo = modo === 'entrar' ? 'Entrar' : modo === 'cadastrar' ? 'Criar conta' : 'Recuperar senha';
  return (
    <div className="entrada-pagina">
      <section className="entrada-arte">
        <div className="trama" />
        <div className="linha" style={{ position: 'relative' }}><span className="marca-selo" style={{ background: 'rgba(255,255,255,.08)' }}><Selo tamanho={22} /></span><span className="marca-nome" style={{ color: '#fffdf8' }}>Sentinela</span></div>
        <div style={{ position: 'relative' }}>
          <span className="sobretitulo" style={{ color: '#d4a64a' }}>Colégio Militar Tiradentes · 6º ano</span>
          <h1>Estude com as provas de verdade. Treine com questões novas.</h1>
          <p style={{ maxWidth: '46ch', opacity: .85, fontSize: 16.5, marginTop: 14 }}>420 questões oficiais de 2013 a 2026 e 840 inéditas no mesmo estilo, com simulados personalizáveis, correção imediata e acompanhamento do seu progresso.</p>
        </div>
        <div className="linha" style={{ position: 'relative', gap: 28, opacity: .9 }}>
          {[['1.260', 'questões'], ['14', 'provas oficiais'], ['99', 'arquivos para baixar']].map(([n, r]) => <div key={r}><div className="numero" style={{ fontSize: 28, color: '#fffdf8' }}>{n}</div><div className="mini" style={{ opacity: .8 }}>{r}</div></div>)}
        </div>
      </section>
      <section className="entrada-form">
        <form className="cartao" onSubmit={enviar} noValidate>
          <h2 style={{ marginBottom: 4 }}>{titulo}</h2>
          <p className="suave pequeno" style={{ marginTop: 0 }}>{modo === 'entrar' ? 'Seu progresso fica salvo na sua conta e aparece em qualquer aparelho.' : modo === 'cadastrar' ? 'Cada estudante tem sua própria conta e estatísticas.' : 'Informe o e-mail da sua conta.'}</p>
          <div className="coluna" style={{ gap: 14, marginTop: 18 }}>
            {modo === 'cadastrar' && <div className="campo"><label htmlFor="nome">Nome</label><input id="nome" className="entrada" value={nome} onChange={e => setNome(e.target.value)} autoComplete="name" required maxLength={60} /></div>}
            <div className="campo"><label htmlFor="email">E-mail</label><input id="email" type="email" className="entrada" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required maxLength={120} autoCapitalize="none" spellCheck={false} /></div>
            {modo !== 'recuperar' && <div className="campo"><label htmlFor="senha">Senha</label><input id="senha" type="password" className="entrada" value={senha} onChange={e => setSenha(e.target.value)} autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} required minLength={modo === 'cadastrar' ? 8 : 1} />
              {modo === 'cadastrar' && <span className="ajuda">Pelo menos 8 caracteres.</span>}</div>}
            {erro.length > 0 && <div className="feedback nok" role="alert" style={{ marginTop: 0 }}><div className="corpo pequeno">{erro.map((e, i) => <div key={i}>{e}</div>)}</div></div>}
            {aviso && <div className="feedback ok" role="status" style={{ marginTop: 0 }}><div className="corpo pequeno">{aviso}</div></div>}
            <button className="btn btn-primario btn-g" disabled={enviando}>{enviando ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : modo === 'cadastrar' ? 'Criar conta' : 'Enviar link'}</button>
            {modo === 'entrar' && <button type="button" className="btn btn-fantasma btn-p" onClick={() => trocar('recuperar')}>Esqueci minha senha</button>}
            <button type="button" className="btn btn-fantasma" onClick={() => trocar(modo === 'entrar' ? 'cadastrar' : 'entrar')}>
              {modo === 'entrar' ? 'Primeira vez aqui? Criar conta' : 'Já tenho conta'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
