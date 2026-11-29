import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, KeyRound, Palette, ShieldAlert, Type, UserRound } from 'lucide-react';
import { useApp } from '../store.tsx';
import { post } from '../api.ts';
import { exportarHistorico } from '../backend.ts';
import { Modal } from '../components/ui.tsx';
import { CURSOS, caminhoCurso, disponivel, estiloCurso } from './cursos.ts';

/** Conta do usuário na plataforma (vale para todos os cursos). */
export default function Conta() {
  const { usuario, tema, setTema, leitura, setLeitura, toast, setUsuario } = useApp();
  const [senha, setSenha] = useState({ atual: '', nova: '' });
  const [excluir, setExcluir] = useState(false);
  const [senhaExcluir, setSenhaExcluir] = useState('');
  const trocarSenha = async () => { try { await post('/api/auth/senha', senha); setSenha({ atual: '', nova: '' }); toast('Senha alterada'); } catch (e: any) { toast(e.message, 'erro'); } };
  const excluirConta = async () => { try { await post('/api/auth/excluir', { senha: senhaExcluir }); setUsuario(null); } catch (e: any) { toast(e.message, 'erro'); } };
  return (
    <>
      <div className="cabecalho-pagina"><div><span className="sobretitulo">Plataforma</span><h1>Minha conta</h1><p>Dados de acesso, aparência e informações que valem para todos os cursos.</p></div></div>
      <div className="grade g-2">
        <section className="cartao pad">
          <h3 className="linha" style={{ marginBottom: 14 }}><UserRound size={17} />Perfil</h3>
          <div className="linha" style={{ flexWrap: 'nowrap' }}>
            <span className="avatar" style={{ width: 46, height: 46, fontSize: 18 }} aria-hidden>{usuario?.nome.slice(0, 1).toUpperCase()}</span>
            <div style={{ minWidth: 0 }}><strong style={{ display: 'block' }}>{usuario?.nome}</strong><span className="pequeno suave" style={{ wordBreak: 'break-all' }}>{usuario?.usuario}</span></div>
          </div>
          <hr className="separador" />
          <span className="rotulo">Preferências de cada curso</span>
          <div className="coluna" style={{ marginTop: 10, gap: 8 }}>
            {CURSOS.filter(disponivel).map(c => (
              <Link key={c.slug} to={`${caminhoCurso(c)}/configuracoes`} className="linha pequeno conta-curso" style={estiloCurso(c)}>
                <span className="ponto-curso" />{c.titulo}<ArrowRight size={15} style={{ marginLeft: 'auto' }} />
              </Link>
            ))}
          </div>
        </section>
        <section className="cartao pad">
          <h3 className="linha" style={{ marginBottom: 12 }}><Palette size={17} />Aparência</h3>
          <span className="rotulo">Tema</span>
          <div className="chips" style={{ margin: '6px 0 14px' }}>{([['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']] as const).map(([v, r]) => <button key={v} className="chip" aria-pressed={tema === v} onClick={() => setTema(v)}>{r}</button>)}</div>
          <span className="rotulo linha" style={{ gap: 6 }}><Type size={15} />Tamanho do texto das questões</span>
          <div className="chips" style={{ marginTop: 6 }}>{([[0.92, 'Menor'], [1, 'Padrão'], [1.1, 'Maior'], [1.22, 'Grande']] as const).map(([v, r]) => <button key={v} className="chip" aria-pressed={leitura === v} onClick={() => setLeitura(v)}>{r}</button>)}</div>
        </section>
        <section className="cartao pad">
          <h3 className="linha" style={{ marginBottom: 12 }}><KeyRound size={17} />Alterar senha</h3>
          <div className="coluna">
            <input type="password" className="entrada" placeholder="Senha atual" autoComplete="current-password" value={senha.atual} onChange={e => setSenha({ ...senha, atual: e.target.value })} aria-label="Senha atual" />
            <input type="password" className="entrada" placeholder="Nova senha (mínimo 8 caracteres)" autoComplete="new-password" value={senha.nova} onChange={e => setSenha({ ...senha, nova: e.target.value })} aria-label="Nova senha" />
            <button className="btn btn-sec btn-p" style={{ alignSelf: 'flex-start' }} disabled={!senha.atual || senha.nova.length < 8} onClick={trocarSenha}>Alterar senha</button>
          </div>
        </section>
        <section className="cartao pad">
          <h3 className="linha" style={{ marginBottom: 12 }}><Download size={17} />Seus dados</h3>
          <p className="pequeno suave" style={{ marginTop: 0 }}>Baixe todo o seu histórico de respostas (data, questão, resposta, gabarito, acerto e tempo).</p>
          <div className="linha"><button className="btn btn-sec btn-p" onClick={() => exportarHistorico('csv')}>CSV (planilha)</button><button className="btn btn-sec btn-p" onClick={() => exportarHistorico('json')}>JSON</button></div>
          <hr className="separador" />
          <button className="btn btn-perigo btn-p" onClick={() => setExcluir(true)}><ShieldAlert size={15} />Excluir minha conta</button>
        </section>
      </div>
      <Modal titulo="Excluir conta?" aberto={excluir} onFechar={() => setExcluir(false)} rodape={<><button className="btn btn-fantasma" onClick={() => setExcluir(false)}>Cancelar</button><button className="btn btn-perigo" disabled={!senhaExcluir} onClick={excluirConta}>Excluir tudo</button></>}>
        <p style={{ marginTop: 0 }}>Sua conta e todo o seu progresso em todos os cursos (respostas, simulados, favoritos e anotações) serão apagados definitivamente. Isso não pode ser desfeito.</p>
        <input type="password" className="entrada" placeholder="Confirme com sua senha" value={senhaExcluir} onChange={e => setSenhaExcluir(e.target.value)} aria-label="Senha para confirmar" />
      </Modal>
    </>
  );
}
