import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardList, Layers, Play, Plus, RotateCw, Trash2 } from 'lucide-react';
import { useApp } from '../store.tsx';
import { del, get, post } from '../api.ts';
import { Carregando, Modal, Vazio, dataHora, duracao, pct } from '../components/ui.tsx';
import { NOME_MODO } from '../util.ts';

export default function Simulados() {
  const { toast } = useApp();
  const nav = useNavigate();
  const [sims, setSims] = useState<any[] | null>(null);
  const [modelos, setModelos] = useState<any[]>([]);
  const [aba, setAba] = useState<'todos' | 'andamento' | 'finalizado'>('todos');
  const [excluir, setExcluir] = useState<any>(null);
  const carregar = () => Promise.all([get('/api/simulados'), get('/api/salvos')]).then(([s, m]) => { setSims(s); setModelos(m.filter((x: any) => x.tipo === 'modelo')); }).catch(e => toast(e.message, 'erro'));
  useEffect(() => { carregar(); }, []);
  const usarModelo = async (m: any) => {
    const { editor, ...d } = m.dados;
    try { const r = await post('/api/simulados', { ...d, titulo: `${m.nome} · ${new Date().toLocaleDateString('pt-BR')}`, config: { ...d.config, seed: undefined } }); nav(`/simulados/${r.id}`); }
    catch (e: any) { toast(e.message + (e.detalhes?.length ? ' ' + e.detalhes.join(' ') : ''), 'erro'); }
  };
  const refazer = async (s: any) => { try { const r = await post(`/api/simulados/${s.id}/refazer`); nav(`/simulados/${r.id}`); } catch (e: any) { toast(e.message, 'erro'); } };
  const confirmarExcluir = async () => { await del(`/api/simulados/${excluir.id}`).catch(e => toast(e.message, 'erro')); setExcluir(null); toast('Simulado excluído'); carregar(); };

  if (!sims) return <Carregando />;
  const lista = sims.filter(s => aba === 'todos' || s.status === aba);
  return (
    <>
      <div className="cabecalho-pagina">
        <div><span className="sobretitulo">Treino cronometrado</span><h1>Simulados</h1><p>Monte provas sob medida, retome as que ficaram pela metade e compare suas tentativas.</p></div>
        <Link to="/simulados/novo" className="btn btn-primario"><Plus size={16} />Novo simulado</Link>
      </div>
      {modelos.length > 0 && (
        <section className="cartao pad" style={{ marginBottom: 16 }}>
          <div className="cartao-titulo"><h3><Layers size={17} />Modelos salvos</h3><span className="mini suave">Cada uso sorteia novas questões com as mesmas regras</span></div>
          <div className="grade g-3">
            {modelos.map(m => (
              <div key={m.id} className="cartao cartao-questao">
                <strong>{m.nome}</strong>
                <span className="mini suave">{m.dados.config.total} questões · {NOME_MODO[m.dados.modo]}</span>
                <div className="linha" style={{ marginTop: 4 }}>
                  <button className="btn btn-primario btn-p" onClick={() => usarModelo(m)}><Play size={14} />Gerar e começar</button>
                  <button className="btn btn-fantasma btn-p" onClick={() => { sessionStorage.setItem('modelo-simulado', JSON.stringify(m.dados.editor ?? {})); nav('/simulados/novo?modelo=1'); }}>Editar</button>
                  <button className="btn btn-fantasma btn-icone" aria-label={`Excluir modelo ${m.nome}`} onClick={async () => { await del(`/api/salvos/${m.id}`); carregar(); }}><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      <div className="chips" style={{ marginBottom: 12 }} role="tablist">
        {([['todos', `Todos (${sims.length})`], ['andamento', `Em andamento (${sims.filter(s => s.status === 'andamento').length})`], ['finalizado', `Concluídos (${sims.filter(s => s.status === 'finalizado').length})`]] as const).map(([v, r]) => <button key={v} role="tab" aria-selected={aba === v} className="chip" aria-pressed={aba === v} onClick={() => setAba(v)}>{r}</button>)}
      </div>
      <section className="cartao">
        {lista.length === 0 ? <Vazio icone={<ClipboardList />} titulo={sims.length ? 'Nada nesta aba' : 'Você ainda não fez nenhum simulado'} acao={<Link to="/simulados/novo" className="btn btn-primario">Montar simulado</Link>}>Os simulados ficam salvos aqui, com o progresso e o resultado de cada tentativa.</Vazio> : (
          <div className="rolavel-x">
            <table className="tabela empilhar">
              <thead><tr><th>Simulado</th><th>Modo</th><th>Questões</th><th>Resultado</th><th>Tempo</th><th>Data</th><th /></tr></thead>
              <tbody>
                {lista.map(s => (
                  <tr key={s.id}>
                    <td><Link to={`/simulados/${s.id}`} style={{ fontWeight: 700 }}>{s.titulo}</Link>{s.status === 'andamento' && <div><span className="etiqueta" style={{ background: 'var(--latao-claro)', color: 'var(--latao)', borderColor: 'transparent' }}>Em andamento</span></div>}</td>
                    <td className="pequeno suave">{NOME_MODO[s.modo]}</td>
                    <td className="pequeno" data-rot="Questões"><span className="numero">{s.total}</span></td>
                    <td className="resultado">{s.status === 'finalizado' ? <span className="numero" style={{ fontSize: 17, color: s.pontos / s.total >= .7 ? 'var(--certo)' : s.pontos / s.total < .5 ? 'var(--erro)' : 'var(--aviso)' }}>{pct(s.pontos / s.total)} <span className="mini suave">({s.acertos}/{s.total})</span></span> : '—'}</td>
                    <td className="pequeno" data-rot="Tempo">{duracao(s.tempoMs)}</td>
                    <td className="pequeno suave">{dataHora(s.finalizadoEm ?? s.criadoEm)}</td>
                    <td className="acoes">
                      <div className="linha" style={{ flexWrap: 'nowrap', justifyContent: 'flex-end' }}>
                        {s.status === 'andamento' ? <Link to={`/simulados/${s.id}`} className="btn btn-latao btn-p"><Play size={14} />Continuar</Link>
                          : <><Link to={`/simulados/${s.id}`} className="btn btn-sec btn-p">Ver resultado</Link><button className="btn btn-fantasma btn-p" onClick={() => refazer(s)} title="Refazer com as mesmas questões"><RotateCw size={14} />Refazer</button></>}
                        <button className="btn btn-fantasma btn-icone" aria-label={`Excluir ${s.titulo}`} onClick={() => setExcluir(s)}><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <Modal titulo="Excluir simulado?" aberto={!!excluir} onFechar={() => setExcluir(null)} rodape={<><button className="btn btn-fantasma" onClick={() => setExcluir(null)}>Cancelar</button><button className="btn btn-perigo" onClick={confirmarExcluir}>Excluir definitivamente</button></>}>
        <p style={{ marginTop: 0 }}>“{excluir?.titulo}” e as respostas registradas nele serão apagados. As estatísticas deixam de contar essas respostas. Isso não pode ser desfeito.</p>
      </Modal>
    </>
  );
}
