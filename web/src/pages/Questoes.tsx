import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Bookmark, CheckSquare, ClipboardList, Play, Save, Search, SearchX, Square, Star, Trash2 } from 'lucide-react';
import { useApp, estadoUsuario } from '../store.tsx';
import { filtrar, type FiltroQuestoes } from '../../../shared/filters.ts';
import { DISCIPLINAS, isSimulavel } from '../../../shared/types.ts';
import { Filtros } from '../components/Filtros.tsx';
import { Modal, SeloOrigem, Vazio, plural } from '../components/ui.tsx';
import { codificarFiltro, decodificarFiltro } from '../util.ts';
import { del, get, post } from '../api.ts';

export const SEQ_KEY = 'sequencia-questoes';

export default function Questoes({ favoritas }: { favoritas?: boolean }) {
  const { questoes, progresso, toast } = useApp();
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const filtro: FiltroQuestoes = useMemo(() => {
    const f = decodificarFiltro(sp.get('f'));
    return favoritas ? { ...f, situacao: ['favoritas'] } : f;
  }, [sp, favoritas]);
  const [busca, setBusca] = useState(filtro.busca ?? '');
  const [limite, setLimite] = useState(30);
  const [selecao, setSelecao] = useState<string[] | null>(null);
  const [salvos, setSalvos] = useState<any[]>([]);
  const [nomeSalvar, setNomeSalvar] = useState<string | null>(null);
  const setFiltro = (f: FiltroQuestoes) => { setSp(p => { const n = new URLSearchParams(p); const c = codificarFiltro(f); if (c && c !== 'e30') n.set('f', c); else n.delete('f'); return n; }, { replace: true }); setLimite(30); };
  useEffect(() => { const t = setTimeout(() => { if ((filtro.busca ?? '') !== busca) setFiltro({ ...filtro, busca: busca || undefined }); }, 250); return () => clearTimeout(t); }, [busca]);
  useEffect(() => { get('/api/salvos').then(s => setSalvos(s.filter((x: any) => x.tipo === 'filtro'))).catch(() => {}); }, []);

  const u = useMemo(() => estadoUsuario(progresso), [progresso]);
  const lista = useMemo(() => filtrar(questoes, filtro, u).sort((a, b) => a.id.localeCompare(b.id)) /* PS2019-MA-16 < PS2019-MA-16-N1 < …: cada original seguida das suas inéditas */, [questoes, filtro, u]);
  const visiveis = lista.slice(0, limite);

  const praticar = (inicio?: string) => {
    const ids = lista.map(q => q.id);
    try { sessionStorage.setItem(SEQ_KEY, JSON.stringify(ids)); } catch { /* sem armazenamento */ }
    nav(`/questoes/${inicio ?? ids[0]}`);
  };
  const salvarFiltro = async () => {
    if (!nomeSalvar?.trim()) return;
    try { await post('/api/salvos', { nome: nomeSalvar.trim(), tipo: 'filtro', dados: filtro }); toast('Filtro salvo'); setNomeSalvar(null); setSalvos((await get('/api/salvos')).filter((x: any) => x.tipo === 'filtro')); }
    catch (e: any) { toast(e.message, 'erro'); }
  };
  const criarComSelecao = () => {
    const ids = (selecao ?? []).filter(id => isSimulavel(questoes.find(q => q.id === id)!));
    try { sessionStorage.setItem('selecao-manual', JSON.stringify(ids)); } catch { /* */ }
    nav('/simulados/novo?manual=1');
  };

  return (
    <>
      <div className="cabecalho-pagina">
        <div>
          <span className="sobretitulo">{favoritas ? 'Sua seleção' : 'Explorar e praticar'}</span>
          <h1>{favoritas ? 'Questões favoritas' : 'Banco de questões'}</h1>
          <p>{favoritas ? 'As questões que você marcou com estrela, para rever quando quiser.' : 'Filtre por matéria, assunto, ano e origem. Responda uma a uma ou transforme o resultado em simulado.'}</p>
        </div>
        <div className="linha">
          <button className="btn btn-sec" onClick={() => setSelecao(selecao ? null : [])}>{selecao ? <><Square size={16} />Cancelar seleção</> : <><CheckSquare size={16} />Selecionar</>}</button>
          <button className="btn btn-primario" disabled={!lista.some(isSimulavel)} onClick={() => praticar(lista.find(isSimulavel)?.id)}><Play size={16} />Praticar estas {lista.length > 0 ? `(${lista.length})` : ''}</button>
        </div>
      </div>
      <div className="layout-filtros">
        <aside className="cartao">
          <Filtros filtro={filtro} onChange={setFiltro} questoes={questoes} ocultar={favoritas ? [] : []} />
          <div style={{ padding: '0 18px 18px' }}>
            <button className="btn btn-fantasma btn-p" onClick={() => setNomeSalvar('')}><Save size={14} />Salvar este filtro</button>
            {salvos.length > 0 && (
              <div style={{ marginTop: 10 }}>
                <div className="mini suave" style={{ marginBottom: 6 }}>Filtros salvos</div>
                {salvos.map(s => (
                  <div key={s.id} className="linha entre pequeno" style={{ padding: '4px 0' }}>
                    <button className="btn btn-fantasma btn-p" style={{ justifyContent: 'flex-start', flex: 1 }} onClick={() => setFiltro(s.dados)}><Bookmark size={14} />{s.nome}</button>
                    <button className="btn btn-fantasma btn-icone" aria-label={`Excluir filtro ${s.nome}`} onClick={async () => { await del(`/api/salvos/${s.id}`); setSalvos(x => x.filter(y => y.id !== s.id)); }}><Trash2 size={14} /></button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
        <section>
          <div className="linha" style={{ marginBottom: 14 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={16} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--suave)' }} />
              <input className="entrada" style={{ paddingLeft: 36 }} placeholder="Pesquisar no enunciado, alternativas, assunto ou código…" value={busca} onChange={e => setBusca(e.target.value)} aria-label="Pesquisar questões" />
            </div>
            <span className="pequeno suave" aria-live="polite">{plural(lista.length, 'questão', 'questões')}</span>
          </div>
          {selecao && (
            <div className="cartao pad linha entre" style={{ marginBottom: 12, padding: '12px 16px' }}>
              <span className="pequeno"><strong>{selecao.length}</strong> selecionadas</span>
              <div className="linha">
                <button className="btn btn-fantasma btn-p" onClick={() => setSelecao(lista.filter(isSimulavel).slice(0, 120).map(q => q.id))}>Selecionar todas (até 120)</button>
                <button className="btn btn-primario btn-p" disabled={!selecao.length} onClick={criarComSelecao}><ClipboardList size={14} />Criar simulado</button>
              </div>
            </div>
          )}
          {lista.length === 0 ? (
            <div className="cartao"><Vazio icone={favoritas ? <Star /> : <SearchX />} titulo={favoritas ? 'Nenhuma favorita ainda' : 'Nenhuma questão encontrada'}>{favoritas ? 'Toque na estrela de uma questão para guardá-la aqui.' : 'Tente remover algum filtro ou mudar a pesquisa.'}</Vazio></div>
          ) : (
            <div className="coluna">
              {visiveis.map(q => {
                const ult = progresso.ultimo[q.id];
                const sel = selecao?.includes(q.id);
                const conteudo = (
                  <>
                    <div className="linha" style={{ gap: 8 }}>
                      {selecao && (isSimulavel(q) ? (sel ? <CheckSquare size={18} color="var(--naval-2)" /> : <Square size={18} className="suave" />) : <Square size={18} style={{ opacity: .25 }} />)}
                      <span className={`estado-ponto ${ult === undefined ? 'nao' : ult ? 'ok' : 'nok'}`} title={ult === undefined ? 'Não respondida' : ult ? 'Acertou na última tentativa' : 'Errou na última tentativa'} />
                      <SeloOrigem q={q} />
                      <span className="mini suave">{DISCIPLINAS[q.disciplina]} · {q.assunto} · {q.dificuldade}</span>
                      {progresso.favoritos.includes(q.id) && <Star size={14} fill="var(--latao-2)" color="var(--latao-2)" />}
                      {q.status !== 'ok' && <span className={`etiqueta ${q.status === 'discursiva' ? '' : 'alerta'}`}>{q.status === 'anulada' ? 'Anulada' : q.status === 'discursiva' ? 'Redação' : 'Sem gabarito'}</span>}
                      <span className="mini suave" style={{ marginLeft: 'auto' }}>{q.id}</span>
                    </div>
                    <div className="trecho">{q.enunciado || q.itens[0]?.texto}</div>
                  </>
                );
                return selecao
                  ? <button key={q.id} type="button" className="cartao cartao-questao" style={{ textAlign: 'left', cursor: isSimulavel(q) ? 'pointer' : 'not-allowed', borderColor: sel ? 'var(--naval-2)' : undefined }} disabled={!isSimulavel(q)}
                    onClick={() => setSelecao(s => (s!.includes(q.id) ? s!.filter(x => x !== q.id) : s!.length >= 120 ? s! : [...s!, q.id]))}>{conteudo}</button>
                  : <Link key={q.id} to={`/questoes/${q.id}`} className="cartao cartao-questao" onClick={() => { try { sessionStorage.setItem(SEQ_KEY, JSON.stringify(lista.map(x => x.id))); } catch { /* */ } }}>{conteudo}</Link>;
              })}
              {limite < lista.length && <button className="btn btn-sec" onClick={() => setLimite(l => l + 30)}>Mostrar mais ({lista.length - limite} restantes)</button>}
            </div>
          )}
        </section>
      </div>
      <Modal titulo="Salvar filtro" aberto={nomeSalvar !== null} onFechar={() => setNomeSalvar(null)} rodape={<><button className="btn btn-fantasma" onClick={() => setNomeSalvar(null)}>Cancelar</button><button className="btn btn-primario" onClick={salvarFiltro} disabled={!nomeSalvar?.trim()}>Salvar</button></>}>
        <div className="campo"><label htmlFor="nf">Nome do filtro</label><input id="nf" className="entrada" maxLength={60} value={nomeSalvar ?? ''} onChange={e => setNomeSalvar(e.target.value)} onKeyDown={e => e.key === 'Enter' && salvarFiltro()} placeholder="Ex.: Frações que errei" /></div>
      </Modal>
    </>
  );
}
