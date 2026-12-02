import { semMarcas } from '../../../../../shared/marcas.ts';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Link, useNavigate } from '../../../plataforma/navegacao.tsx';
import { ArrowLeft, ArrowRight, Bookmark, CheckCircle2, ClipboardX, CloudOff, Cloud, Download, Expand, Flag, Grid3x3, Highlighter, Pause, Play, RotateCw, Shrink, Timer } from 'lucide-react';
import { useApp } from '../../../store.tsx';
import { get, post, put } from '../../../api.ts';
import { QuestaoView, type ModoExibicao } from '../../../components/Questao.tsx';
import { Anel, BarrasH } from '../../../components/charts.tsx';
import { Carregando, Modal, SeloOrigem, Vazio, duracao, pct, relogio, useClasseCorpo, useMovel } from '../../../components/ui.tsx';
import { PdfDialog } from '../../../components/PdfDialog.tsx';
import { AreaAnotavel, useAnotacoesLigadas } from '../../../components/anotacoes/AreaAnotavel.tsx';
import { corrigir, respostaCompleta } from '../../../../../shared/grading.ts';
import type { Resposta } from '../../../../../shared/types.ts';
import { NOME_MODO } from '../../../util.ts';
import { useCurso, type Area, type ConfigCurso } from '../../../plataforma/configCurso.tsx';
import type { Correcao, Questao } from '../../../../../shared/types.ts';

/** Nota no estilo Cebraspe/Quadrix: certo soma, errado desconta, em branco vale zero (por item). */
function notaLiquida(qs: Questao[], corr: Record<string, Correcao>) {
  let certos = 0, errados = 0;
  for (const q of qs) for (const r of corr[q.id].itens ?? []) { if (r === true) certos++; else if (r === false) errados++; }
  const itens = qs.reduce((s, q) => s + q.itens.length, 0);
  return { certos, errados, brancos: itens - certos - errados, itens, nota: certos - errados };
}

/** Pontuação ponderada (peso por disciplina) das questões de múltipla escolha, com o mínimo percentual do edital. */
function PontuacaoPonderada({ qs, corr, pesos }: { qs: Questao[]; corr: Record<string, Correcao>; pesos: NonNullable<ConfigCurso['pesos']> }) {
  const peso = (q: Questao) => pesos.peso?.(q) ?? pesos.porDisciplina?.[q.disciplina] ?? 1;
  const max = qs.reduce((s, q) => s + peso(q), 0);
  const obtido = qs.reduce((s, q) => s + (corr[q.id].correta ? peso(q) : 0), 0);
  const p = max ? obtido / max : 0;
  const minimo = pesos.minimoPercentual;
  const ok = minimo != null && p >= minimo;
  const fmt = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return (
    <section className="cartao pad" style={{ marginTop: 16 }}>
      <div className="cartao-titulo"><h3>Pontuação ponderada</h3><span className="mini suave">{pesos.descricao}</span></div>
      <div className="linha" style={{ gap: 28, alignItems: 'baseline' }}>
        <div><div className="numero" style={{ fontSize: 34 }}>{fmt(obtido)}</div><div className="mini suave">de {fmt(max)} pontos possíveis{pesos.totalOficial != null && max !== pesos.totalOficial ? ` (a prova completa vale ${pesos.totalOficial})` : ''}</div></div>
        <div className="pequeno">{pct(p)} dos pontos</div>
        {minimo != null && <span className={`etiqueta ${ok ? 'ok' : ''}`}>{ok ? `Acima do mínimo de ${pct(minimo)}` : `Abaixo do mínimo de ${pct(minimo)}`}</span>}
      </div>
      {pesos.observacao && <p className="mini suave" style={{ marginTop: 8 }}>{pesos.observacao}</p>}
    </section>
  );
}

function NotaLiquida({ qs, corr, areas, minimoTotalProva, texto }: { qs: Questao[]; corr: Record<string, Correcao>; areas?: Area[]; minimoTotalProva?: number; texto?: { completo: string; parcial: string } }) {
  const g = notaLiquida(qs, corr);
  const porArea = (areas ?? []).map(a => ({ a, ...notaLiquida(qs.filter(q => q.subassunto === a.id), corr) })).filter(x => x.itens > 0);
  // a proporção do mínimo só é aplicada quando o simulado reproduz a área inteira da prova
  const completo = porArea.length === (areas?.length ?? 0) && porArea.every(x => x.itens === x.a.itens);
  const minimoTotal = completo ? (minimoTotalProva ?? 0) : null;
  return (
    <section className="cartao pad" style={{ marginTop: 16 }}>
      <div className="cartao-titulo"><h3>Nota líquida</h3><span className="mini suave">cada item errado anula um certo; em branco vale zero</span></div>
      <div className="linha" style={{ gap: 28, alignItems: 'baseline' }}>
        <div><div className="numero" style={{ fontSize: 34, color: g.nota < 0 ? 'var(--erro)' : undefined }}>{g.nota.toLocaleString('pt-BR')}</div><div className="mini suave">de {g.itens} pontos possíveis</div></div>
        <div className="pequeno">{g.certos} certos · {g.errados} errados · {g.brancos} em branco</div>
        {minimoTotal != null && <span className={`etiqueta ${g.nota >= minimoTotal && porArea.every(x => x.nota >= (x.a.minimo ?? 0)) ? 'ok' : ''}`}>{g.nota >= minimoTotal && porArea.every(x => x.nota >= (x.a.minimo ?? 0)) ? 'Acima dos mínimos do edital' : 'Abaixo de algum mínimo do edital'}</span>}
      </div>
      {porArea.length > 0 && (
        <div className="rolavel-x" style={{ marginTop: 12 }}>
          <table className="tabela">
            <thead><tr><th>Área</th><th>Itens</th><th>Certos</th><th>Errados</th><th>Nota</th>{completo && <th>Mínimo</th>}</tr></thead>
            <tbody>{porArea.map(x => (
              <tr key={x.a.id}><td>{x.a.nome}</td><td>{x.itens}</td><td>{x.certos}</td><td>{x.errados}</td>
                <td className="numero" style={{ color: completo && x.a.minimo != null && x.nota < x.a.minimo ? 'var(--erro)' : undefined }}>{x.nota}</td>
                {completo && <td>{x.a.minimo ?? '—'}</td>}</tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {texto && <p className="mini suave" style={{ margin: '10px 0 0' }}>{completo ? texto.completo : texto.parcial}</p>}
    </section>
  );
}

interface Estado { respostas: Record<string, Resposta>; marcadas: string[]; reveladas: string[]; atual: number; tempos: Record<string, number>; decorridoMs: number; pausado?: boolean }

export default function Resolver() {
  const { id } = useParams();
  const { toast } = useApp();
  const [sim, setSim] = useState<any>(null);
  const [erro, setErro] = useState('');
  const carregar = useCallback(() => get(`/api/simulados/${id}`).then(setSim).catch(e => setErro(e.message)), [id]);
  useEffect(() => { setSim(null); carregar(); }, [carregar]);
  if (erro) return <Vazio icone={<ClipboardX />} titulo="Simulado não encontrado">{erro}<div style={{ marginTop: 12 }}><Link className="btn btn-sec" to="/simulados">Voltar</Link></div></Vazio>;
  if (!sim) return <Carregando texto="Abrindo simulado…" />;
  if (sim.status === 'finalizado') return <Resultado sim={sim} />;
  return <Resolucao sim={sim} aoFinalizar={() => { toast('Simulado finalizado!'); carregar(); }} />;
}

function Resolucao({ sim, aoFinalizar }: { sim: any; aoFinalizar: () => void }) {
  const { porId, textos, toast, registrarResultado, recarregarProgresso } = useApp();
  const notaLiq = !!useCurso().notaLiquida;
  const ids: string[] = sim.questoes;
  const qs = ids.map(i => porId.get(i)).filter(Boolean) as NonNullable<ReturnType<typeof porId.get>>[];
  const [e, setE] = useState<Estado>(() => ({ respostas: {}, marcadas: [], reveladas: [], atual: 0, tempos: {}, decorridoMs: 0, ...sim.estado, pausado: false }));
  const [salvo, setSalvo] = useState<'ok' | 'salvando' | 'erro'>('ok');
  const [confirmar, setConfirmar] = useState(false);
  const [finalizando, setFinalizando] = useState(false);
  const [foco, setFoco] = useState(false);
  const [folhaMapa, setFolhaMapa] = useState(false);
  const [anotar, setAnotar] = useAnotacoesLigadas();
  const movel = useMovel();
  useClasseCorpo('com-acao-fixa', movel);
  useClasseCorpo('sem-tabbar', movel);
  const ref = useRef(e); ref.current = e;
  const sujo = useRef(false);
  const ultimoTick = useRef(Date.now());
  const pausaPermitida = sim.config.permitirPausa !== false;
  const limiteMs = sim.cronometro && sim.limiteMin ? sim.limiteMin * 60000 : null;
  const q = qs[Math.min(e.atual, qs.length - 1)];
  const modoQ: ModoExibicao = sim.modo;

  const atualizar = (f: (x: Estado) => Estado) => { setE(x => f(x)); sujo.current = true; };

  // relógio: acumula tempo total e tempo por questão
  useEffect(() => {
    ultimoTick.current = Date.now();
    const t = setInterval(() => {
      const agora = Date.now(); const dt = agora - ultimoTick.current; ultimoTick.current = agora;
      if (ref.current.pausado || document.hidden) return;
      setE(x => { const qid = ids[x.atual]; return { ...x, decorridoMs: x.decorridoMs + dt, tempos: { ...x.tempos, [qid]: (x.tempos[qid] ?? 0) + dt } }; });
      sujo.current = true;
    }, 1000);
    return () => clearInterval(t);
  }, []);

  // salvamento automático
  const salvar = useCallback(async (keepalive = false) => {
    if (!sujo.current) return;
    sujo.current = false; setSalvo('salvando');
    const { pausado, ...corpo } = ref.current;
    try {
      // o Firestore guarda a gravação no cache local e a envia mesmo se a página for fechada em seguida
      void keepalive;
      await put(`/api/simulados/${sim.id}/estado`, { ...corpo, pausado });
      setSalvo('ok');
    } catch { sujo.current = true; setSalvo('erro'); }
  }, [sim.id]);
  useEffect(() => { const t = setInterval(() => salvar(), 8000); const sair = () => salvar(true); window.addEventListener('pagehide', sair); return () => { clearInterval(t); window.removeEventListener('pagehide', sair); salvar(true); }; }, [salvar]);
  useEffect(() => { const t = setTimeout(() => salvar(), 1200); return () => clearTimeout(t); }, [e.respostas, e.marcadas, e.atual, salvar]);
  useEffect(() => { document.documentElement.classList.toggle('modo-foco', foco); return () => document.documentElement.classList.remove('modo-foco'); }, [foco]);

  const finalizar = useCallback(async (porTempo = false) => {
    setFinalizando(true);
    const { pausado, ...estado } = ref.current;
    try {
      await post(`/api/simulados/${sim.id}/finalizar`, { estado });
      for (const qq of qs) { const c = corrigir(qq, estado.respostas[qq.id] ?? null); registrarResultado(qq.id, c.correta); }
      recarregarProgresso();
      if (porTempo) toast('O tempo acabou. Suas respostas foram enviadas.');
      aoFinalizar();
    } catch (er: any) { toast(er.message, 'erro'); setFinalizando(false); }
  }, [sim.id]);

  useEffect(() => { if (limiteMs && e.decorridoMs >= limiteMs && !finalizando) finalizar(true); }, [e.decorridoMs]);

  const ir = (i: number) => atualizar(x => ({ ...x, atual: Math.max(0, Math.min(qs.length - 1, i)) }));
  // nos modos de estudo com revelação, a resposta trava depois de ver o gabarito
  const travadaPorRevelacao = (modoQ === 'estudo_imediato' || modoQ === 'estudo_selecao') && e.reveladas.includes(q.id);
  const marcar = () => atualizar(x => ({ ...x, marcadas: x.marcadas.includes(q.id) ? x.marcadas.filter(m => m !== q.id) : [...x.marcadas, q.id] }));

  useEffect(() => {
    const k = (ev: KeyboardEvent) => {
      if ((ev.target as HTMLElement).closest('input, textarea, select') || ev.ctrlKey || ev.metaKey || ref.current.pausado) return;
      if (ev.key === 'ArrowRight') ir(ref.current.atual + 1);
      if (ev.key === 'ArrowLeft') ir(ref.current.atual - 1);
      if (ev.key.toLowerCase() === 'm') marcar();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const respondidas = qs.filter(x => { const r = e.respostas[x.id]; return r != null && (!Array.isArray(r) || r.some(Boolean)); }).length;
  const incompletas = qs.filter(x => x.tipo === 'ce' && e.respostas[x.id] != null && !respostaCompleta(x, e.respostas[x.id])).length;
  const restante = limiteMs ? limiteMs - e.decorridoMs : null;
  const marcada = e.marcadas.includes(q.id);
  const painel = (
    <>
          {sim.cronometro && (
            <div className="linha entre">
              <div><div className="mini suave linha" style={{ gap: 5 }}><Timer size={13} />{restante != null ? 'Tempo restante' : 'Tempo'}</div>
                <div className={`relogio ${restante != null && restante < 5 * 60000 ? 'pulsar' : ''}`} style={{ color: restante != null && restante < 5 * 60000 ? 'var(--erro)' : undefined }}>{relogio(restante ?? e.decorridoMs)}</div></div>
              {pausaPermitida && <button className="btn btn-sec btn-p" onClick={() => { atualizar(x => ({ ...x, pausado: !x.pausado })); setTimeout(() => salvar(), 50); }}>{e.pausado ? <><Play size={14} />Retomar</> : <><Pause size={14} />Pausar</>}</button>}
            </div>
          )}
          <div>
            <div className="linha entre pequeno" style={{ marginBottom: 6 }}><span>{respondidas} de {qs.length} respondidas</span><span className="suave">{pct(respondidas / qs.length)}</span></div>
            <div className="barra"><span style={{ width: `${(respondidas / qs.length) * 100}%` }} /></div>
          </div>
          <div className="mapa" role="navigation" aria-label="Mapa de questões">
            {qs.map((x, i) => {
              const r = e.respostas[x.id]; const resp = r != null && (!Array.isArray(r) || r.some(Boolean));
              const rev = modoQ !== 'prova' && (modoQ === 'estudo_junto' || e.reveladas.includes(x.id)) && resp;
              const c = rev ? corrigir(x, r) : null;
              return <button key={x.id} className={`${resp ? 'resp' : ''} ${i === e.atual ? 'atual' : ''} ${e.marcadas.includes(x.id) ? 'marc' : ''} ${c ? (c.correta ? 'ok' : 'nok') : ''}`}
                onClick={() => { ir(i); setFolhaMapa(false); }} aria-label={`Questão ${i + 1}${resp ? ', respondida' : ''}${e.marcadas.includes(x.id) ? ', marcada' : ''}`} aria-current={i === e.atual}>{i + 1}</button>;
            })}
          </div>
          <div className="linha mini suave" style={{ gap: 12 }}>
            <span className="linha" style={{ gap: 4 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--naval-claro)', border: '1.5px solid var(--naval-2)' }} />respondida</span>
            <span className="linha" style={{ gap: 4 }}><span style={{ width: 7, height: 7, borderRadius: 9, background: 'var(--latao)' }} />marcada</span>
          </div>
          <button className="btn btn-latao" onClick={() => { setFolhaMapa(false); setConfirmar(true); }} disabled={finalizando}><CheckCircle2 size={16} />Finalizar simulado</button>
          <p className="mini suave so-desktop" style={{ margin: 0 }}>Atalhos: ← → navegar · 1–5 responder · M marcar. Você pode sair e voltar: o progresso fica salvo.</p>
    </>
  );

  return (
    <>
      <div className="progresso-fino" aria-hidden><span style={{ width: `${(respondidas / qs.length) * 100}%` }} /></div>
      <div className="cab-resolver">
        <div style={{ minWidth: 0, flex: 1 }}><span className="sobretitulo">{NOME_MODO[sim.modo]}</span><h2>{sim.titulo}</h2></div>
        <div className="linha">
          {movel && <Link to="/simulados" className="btn btn-fantasma btn-p" style={{ marginLeft: -8 }}><ArrowLeft size={15} />Sair</Link>}
          {movel && sim.cronometro && <button type="button" className={`relogio-chip ${restante != null && restante < 5 * 60000 ? 'alerta pulsar' : ''}`} onClick={() => setFolhaMapa(true)} aria-label="Tempo e mapa de questões"><Timer size={15} />{relogio(restante ?? e.decorridoMs)}</button>}
          <span className="estado-salvo" aria-live="polite">{salvo === 'ok' ? <><Cloud size={14} />Progresso salvo</> : salvo === 'salvando' ? 'Salvando…' : <><CloudOff size={14} color="var(--erro)" />Sem conexão — tentaremos de novo</>}</span>
          <button type="button" role="switch" aria-checked={anotar} className="anot-chave" onClick={() => setAnotar(!anotar)} title={anotar ? 'Desligar as ferramentas de anotação' : 'Grifar, sublinhar, escrever e desenhar sobre a questão'} data-testid="chave-anotar">
            <Highlighter size={16} /><span className="anot-chave-rot">Anotar</span><span className="anot-chave-trilho" aria-hidden><span /></span>
          </button>
          <button className="btn btn-fantasma btn-icone" onClick={() => setFoco(f => !f)} title={foco ? 'Sair do modo foco' : 'Modo foco'} aria-label="Modo foco">{foco ? <Shrink size={17} /> : <Expand size={17} />}</button>
        </div>
      </div>
      <div className="resolver">
        <div style={{ position: 'relative' }}>
          {e.pausado ? (
            <div className="cartao"><Vazio icone={<Pause />} titulo="Simulado pausado">O cronômetro está parado e as questões ficam ocultas até você voltar.<div style={{ marginTop: 14 }}><button className="btn btn-primario" onClick={() => atualizar(x => ({ ...x, pausado: false }))}><Play size={16} />Retomar</button></div></Vazio></div>
          ) : (
            <AreaAnotavel key={q.id} chave={`${sim.id}:${q.id}`} ativo={anotar}>
              <QuestaoView q={q} textos={textos} modo={modoQ} numero={`${e.atual + 1}.`} resposta={e.respostas[q.id] ?? null} teclado
                onResposta={travadaPorRevelacao ? undefined : r => atualizar(x => ({ ...x, respostas: { ...x.respostas, [q.id]: r } }))}
                revelado={travadaPorRevelacao} onRevelar={() => atualizar(x => ({ ...x, reveladas: x.reveladas.includes(q.id) ? x.reveladas : [...x.reveladas, q.id] }))} />
            </AreaAnotavel>
          )}
          {!movel && <div className="barra-resolver">
            <button className="btn btn-sec" disabled={e.atual === 0} onClick={() => ir(e.atual - 1)}><ArrowLeft size={16} />Anterior</button>
            <button className={`btn ${e.marcadas.includes(q.id) ? 'btn-latao' : 'btn-fantasma'}`} onClick={marcar} aria-pressed={e.marcadas.includes(q.id)} title="Marcar para revisar (M)"><Flag size={16} />{e.marcadas.includes(q.id) ? 'Marcada' : 'Marcar'}</button>
            {e.atual < qs.length - 1 ? <button className="btn btn-primario" onClick={() => ir(e.atual + 1)}>Próxima<ArrowRight size={16} /></button>
              : <button className="btn btn-latao" onClick={() => setConfirmar(true)}><CheckCircle2 size={16} />Finalizar</button>}
          </div>}
        </div>
        {!movel && <aside className="cartao painel-nav coluna" style={{ gap: 14 }}>{painel}</aside>}
      </div>
      {movel && !e.pausado && (
        <div className="acao-fixa">
          <button className="btn btn-sec btn-icone" disabled={e.atual === 0} onClick={() => ir(e.atual - 1)} aria-label="Questão anterior"><ArrowLeft size={18} /></button>
          <button className={`btn btn-icone ${marcada ? 'btn-latao' : 'btn-sec'}`} onClick={marcar} aria-pressed={marcada} aria-label={marcada ? 'Desmarcar questão' : 'Marcar para revisar'}><Flag size={17} /></button>
          <button className="btn btn-sec crescer" onClick={() => setFolhaMapa(true)} aria-label="Abrir mapa de questões"><Grid3x3 size={16} /><span className="numero" style={{ fontSize: 16 }}>{e.atual + 1}</span><span className="suave">/ {qs.length}</span></button>
          {e.atual < qs.length - 1
            ? <button className="btn btn-primario crescer" onClick={() => ir(e.atual + 1)}>Próxima<ArrowRight size={16} /></button>
            : <button className="btn btn-latao crescer" onClick={() => setConfirmar(true)}><CheckCircle2 size={16} />Finalizar</button>}
        </div>
      )}
      <Modal titulo="Mapa do simulado" aberto={movel && folhaMapa} onFechar={() => setFolhaMapa(false)}>
        <div className="coluna" style={{ gap: 16 }}>{painel}</div>
      </Modal>
      <Modal titulo="Finalizar simulado?" aberto={confirmar} onFechar={() => setConfirmar(false)}
        rodape={<><button className="btn btn-fantasma" onClick={() => setConfirmar(false)}>Continuar resolvendo</button><button className="btn btn-latao" disabled={finalizando} onClick={() => finalizar()}>{finalizando ? 'Enviando…' : 'Finalizar e ver resultado'}</button></>}>
        <div className="coluna">
          <p style={{ margin: 0 }}>Você respondeu <strong>{respondidas}</strong> de <strong>{qs.length}</strong> questões.</p>
          {qs.length - respondidas > 0 && <div className={`feedback ${notaLiq && qs.every(q => q.tipo === 'ce') ? 'neutro' : 'nok'}`} style={{ marginTop: 0 }}><div className="corpo pequeno">{notaLiq && qs.every(q => q.tipo === 'ce') ?`${qs.length - respondidas} itens em branco valem zero (não descontam, como na prova).` : `${qs.length - respondidas} questões em branco contarão como erradas.`}</div></div>}
          {incompletas > 0 && <div className="feedback neutro" style={{ marginTop: 0 }}><div className="corpo pequeno">{incompletas} questões de certo/errado têm itens sem resposta.</div></div>}
          {e.marcadas.length > 0 && <div className="pequeno">Marcadas para revisar: {e.marcadas.map(m => <button key={m} className="btn btn-fantasma btn-p" onClick={() => { setConfirmar(false); ir(ids.indexOf(m)); }}>{ids.indexOf(m) + 1}</button>)}</div>}
          <p className="mini suave" style={{ margin: 0 }}>Depois de finalizar, as respostas não podem ser alteradas.</p>
        </div>
      </Modal>
    </>
  );
}

function Resultado({ sim }: { sim: any }) {
  const { porId, textos } = useApp();
  const cfg = useCurso();
  const nav = useNavigate();
  const ids: string[] = sim.questoes;
  const qs = ids.map(i => porId.get(i)!).filter(Boolean);
  const est: Estado = sim.estado;
  const [filtro, setFiltro] = useState<'todas' | 'erradas' | 'certas' | 'marcadas' | 'branco'>('todas');
  const [atual, setAtual] = useState<number | null>(null);
  const [pdf, setPdf] = useState(false);
  const [outras, setOutras] = useState<any[]>([]);
  useEffect(() => { get('/api/simulados').then(l => setOutras(l.filter((s: any) => s.status === 'finalizado' && s.id !== sim.id && JSON.stringify(s.config) === JSON.stringify(sim.config)))).catch(() => {}); }, [sim.id]);
  const corr = useMemo(() => Object.fromEntries(qs.map(q => [q.id, corrigir(q, est.respostas?.[q.id] ?? null)])), [sim]);
  const porDisc = cfg.disciplinas.map(({ id: d, nome }) => { const l = qs.filter(q => q.disciplina === d); return { rotulo: nome, n: l.length, pct: l.length ? l.reduce((s, q) => s + corr[q.id].pontos, 0) / l.length : 0 }; }).filter(x => x.n);
  const porOrigem = (['real', 'inedita'] as const).map(o => { const l = qs.filter(q => q.origem === o); return { rotulo: o === 'real' ? 'Reais' : 'Inéditas', n: l.length, pct: l.length ? l.reduce((s, q) => s + corr[q.id].pontos, 0) / l.length : 0 }; }).filter(x => x.n);
  const assuntos = [...new Set(qs.map(q => q.assunto))].map(a => { const l = qs.filter(q => q.assunto === a); return { rotulo: a, n: l.length, pct: l.reduce((s, q) => s + corr[q.id].pontos, 0) / l.length }; }).sort((a, b) => a.pct - b.pct);
  const p = sim.total ? sim.pontos / sim.total : 0;
  const lista = qs.map((q, i) => ({ q, i })).filter(({ q }) => {
    const c = corr[q.id];
    return filtro === 'todas' || (filtro === 'erradas' && c.respondida && !c.correta) || (filtro === 'certas' && c.correta) || (filtro === 'marcadas' && est.marcadas?.includes(q.id)) || (filtro === 'branco' && !c.respondida);
  });
  const refazer = async () => { const r = await post(`/api/simulados/${sim.id}/refazer`); nav(`/simulados/${r.id}`); };
  const brancos = qs.filter(q => !corr[q.id].respondida).length;

  return (
    <>
      <div className="cabecalho-pagina">
        <div><span className="sobretitulo">Resultado · {NOME_MODO[sim.modo]}</span><h1>{sim.titulo}</h1><p>Concluído em {new Date(sim.finalizadoEm).toLocaleString('pt-BR')} · tempo total {duracao(sim.tempoMs)}</p></div>
        <div className="linha">
          <button className="btn btn-sec" onClick={() => setPdf(true)}><Download size={16} />PDF</button>
          <button className="btn btn-sec" onClick={refazer}><RotateCw size={16} />Refazer</button>
          <Link className="btn btn-primario" to="/simulados/novo">Novo simulado</Link>
        </div>
      </div>
      <div className="grade g-split-inv">
        <section className="cartao pad linha" style={{ gap: 24, alignItems: 'center' }}>
          <Anel valor={p} tamanho={150} espessura={13} rotulo="aproveitamento" cor={p >= .7 ? 'var(--certo)' : p < .5 ? 'var(--erro)' : 'var(--latao-2)'} />
          <div className="coluna" style={{ gap: 6 }}>
            <div className="numero" style={{ fontSize: 26 }}>{sim.acertos} <span className="suave" style={{ fontSize: 16 }}>de {sim.total} certas</span></div>
            <div className="pequeno suave">{sim.pontos !== sim.acertos && `${sim.pontos.toFixed(1).replace('.', ',')} pontos (itens de certo/errado contam por item) · `}{brancos} em branco</div>
            <div className="pequeno suave">Tempo médio por questão: <strong>{duracao(sim.tempoMs / Math.max(1, sim.total))}</strong></div>
            {outras.length > 0 && <div className="pequeno">Outras tentativas: {outras.map(o => <Link key={o.id} to={`/simulados/${o.id}`} style={{ marginRight: 8 }}>{pct(o.pontos / o.total)}</Link>)}</div>}
          </div>
        </section>
        <section className="cartao pad grade g-2">
          <div><h4 style={{ fontFamily: 'var(--sans)', fontSize: 13, marginBottom: 10 }}>Por matéria</h4><BarrasH dados={porDisc} /><h4 style={{ fontFamily: 'var(--sans)', fontSize: 13, margin: '16px 0 10px' }}>Por origem</h4><BarrasH dados={porOrigem} /></div>
          <div><h4 style={{ fontFamily: 'var(--sans)', fontSize: 13, marginBottom: 10 }}>Por assunto</h4><BarrasH dados={assuntos.slice(0, 7)} /></div>
        </section>
      </div>
      {cfg.notaLiquida && qs.some(q => q.tipo === 'ce') && <NotaLiquida qs={qs.filter(q => q.tipo === 'ce')} corr={corr} areas={cfg.areas} minimoTotalProva={cfg.minimoTotal} texto={cfg.textoMinimos} />}
      {cfg.pesos && qs.some(q => q.tipo === 'me') && <PontuacaoPonderada qs={qs.filter(q => q.tipo === 'me')} corr={corr} pesos={cfg.pesos} />}
      <section style={{ marginTop: 18 }}>
        <div className="linha entre" style={{ marginBottom: 10 }}>
          <h2>Revisão das questões</h2>
          <div className="chips">{([['todas', 'Todas'], ['erradas', 'Erradas'], ['certas', 'Certas'], ['branco', 'Em branco'], ['marcadas', 'Marcadas']] as const).map(([v, r]) => <button key={v} className="chip" aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{r}</button>)}</div>
        </div>
        <div className="cartao">
          {lista.length === 0 ? <Vazio icone={<Bookmark />} titulo="Nenhuma questão neste filtro" /> : (
            <div className="lista">
              {lista.map(({ q, i }) => {
                const c = corr[q.id];
                return (
                  <button key={q.id} className="lista-item" onClick={() => setAtual(i)}>
                    <span className="numero" style={{ width: 28 }}>{i + 1}</span>
                    <span className={`estado-ponto ${!c.respondida ? 'nao' : c.correta ? 'ok' : 'nok'}`} />
                    <SeloOrigem q={q} curto />
                    <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} className="pequeno">{q.assunto} — {semMarcas(q.enunciado || q.itens[0]?.texto || "").slice(0, 90)}</span>
                    <span className="mini suave">{duracao(est.tempos?.[q.id])}</span>
                    <span className="etiqueta">{!c.respondida ? 'Em branco' : q.tipo === 'ce' ? `${Math.round(c.pontos * q.itens.length)}/${q.itens.length} itens` : `${est.respostas[q.id]} · gab. ${q.gabarito}`}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
      <Modal titulo={atual != null ? `Questão ${atual + 1} de ${qs.length}` : ''} aberto={atual != null} onFechar={() => setAtual(null)} largo
        rodape={atual != null && <><button className="btn btn-sec" disabled={atual === 0} onClick={() => setAtual(atual - 1)}><ArrowLeft size={16} />Anterior</button><button className="btn btn-sec" disabled={atual === qs.length - 1} onClick={() => setAtual(atual + 1)}>Próxima<ArrowRight size={16} /></button></>}>
        {atual != null && <QuestaoView q={qs[atual]} textos={textos} modo="revisao" resposta={est.respostas?.[qs[atual].id] ?? null} revelado />}
      </Modal>
      {pdf && <PdfDialog aberto onFechar={() => setPdf(false)} questoes={qs} textos={textos} tituloPadrao={sim.titulo} />}
    </>
  );
}
