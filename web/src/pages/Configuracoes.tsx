import { useEffect, useState } from 'react';
import { Download, KeyRound, Palette, ShieldAlert, Target, Type } from 'lucide-react';
import { useApp } from '../store.tsx';
import { get, post, put } from '../api.ts';
import { exportarHistorico } from '../backend.ts';
import { Carregando, Modal } from '../components/ui.tsx';

export default function Configuracoes() {
  const { tema, setTema, leitura, setLeitura, toast, setUsuario, questoes } = useApp();
  const [pref, setPref] = useState<any>(null);
  const [senha, setSenha] = useState({ atual: '', nova: '' });
  const [excluir, setExcluir] = useState(false);
  const [senhaExcluir, setSenhaExcluir] = useState('');
  const [auditoria, setAuditoria] = useState<any[] | null>(null);
  useEffect(() => { get('/api/preferencias').then(setPref); get('/api/auditoria').then(setAuditoria).catch(() => {}); }, []);
  if (!pref) return <Carregando />;
  const salvarPref = async (p: any) => { try { setPref(await put('/api/preferencias', p)); toast('Metas atualizadas'); } catch (e: any) { toast(e.message, 'erro'); } };
  const trocarSenha = async () => { try { await post('/api/auth/senha', senha); setSenha({ atual: '', nova: '' }); toast('Senha alterada'); } catch (e: any) { toast(e.message, 'erro'); } };
  const excluirConta = async () => { try { await post('/api/auth/excluir', { senha: senhaExcluir }); setUsuario(null); } catch (e: any) { toast(e.message, 'erro'); } };
  const cont = (s: string) => auditoria?.filter(a => a.gravidade === s).length ?? 0;
  return (
    <>
      <div className="cabecalho-pagina"><div><span className="sobretitulo">Conta</span><h1>Configurações</h1></div></div>
      <div className="grade g-2">
        <section className="cartao pad">
          <h3 className="linha" style={{ marginBottom: 12 }}><Target size={17} />Metas de estudo</h3>
          <div className="grade g-2">
            <div className="campo"><label htmlFor="md">Questões por dia</label><input id="md" type="number" className="entrada" min={0} max={500} value={pref.metaDiaria} onChange={e => setPref({ ...pref, metaDiaria: Math.max(0, Math.min(500, Number(e.target.value) || 0)) })} /></div>
            <div className="campo"><label htmlFor="ms">Simulados por semana</label><input id="ms" type="number" className="entrada" min={0} max={50} value={pref.metaSemanalSimulados} onChange={e => setPref({ ...pref, metaSemanalSimulados: Math.max(0, Math.min(50, Number(e.target.value) || 0)) })} /></div>
          </div>
          <button className="btn btn-primario btn-p" style={{ marginTop: 12 }} onClick={() => salvarPref(pref)}>Salvar metas</button>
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
        <section className="cartao pad" style={{ gridColumn: '1 / -1' }}>
          <h3 style={{ marginBottom: 8 }}>Sobre o banco de questões</h3>
          <p className="pequeno" style={{ margin: 0 }}>{questoes.length} questões: {questoes.filter(q => q.origem === 'real').length} reais (provas de 2013 a 2026) e {questoes.filter(q => q.origem === 'inedita').length} inéditas. Gabaritos de 2019 a 2026 são os definitivos oficiais; de 2013 a 2018 a banca não publicou gabarito, e as respostas foram resolvidas e conferidas pelo organizador.</p>
          {auditoria && <p className="pequeno suave" style={{ marginBottom: 0 }}>Auditoria: {cont('alta')} problemas graves pendentes, {cont('media')} observações e {cont('info')} avisos informativos (questões anuladas, textos de terceiros resumidos etc.). O relatório completo está na Biblioteca.</p>}
        </section>
      </div>
      <Modal titulo="Excluir conta?" aberto={excluir} onFechar={() => setExcluir(false)} rodape={<><button className="btn btn-fantasma" onClick={() => setExcluir(false)}>Cancelar</button><button className="btn btn-perigo" disabled={!senhaExcluir} onClick={excluirConta}>Excluir tudo</button></>}>
        <p style={{ marginTop: 0 }}>Todas as suas respostas, simulados, favoritos e anotações serão apagados definitivamente. Isso não pode ser desfeito.</p>
        <input type="password" className="entrada" placeholder="Confirme com sua senha" value={senhaExcluir} onChange={e => setSenhaExcluir(e.target.value)} aria-label="Senha para confirmar" />
      </Modal>
    </>
  );
}
