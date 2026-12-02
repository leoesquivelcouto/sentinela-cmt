import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useNavigate } from '../../../plataforma/navegacao.tsx';
import { AlertTriangle, CheckCircle2, ClipboardList, FileDown, Hourglass, Save, Wand2 } from 'lucide-react';
import { useApp } from '../../../store.tsx';
import { post } from '../../../api.ts';
import type { FiltroQuestoes, Situacao } from '../../../../../shared/filters.ts';
import { distribuir, type ConfigSimulado } from '../../../../../shared/generator.ts';
import { DIFICULDADES, isSimulavel, type Disciplina } from '../../../../../shared/types.ts';
import { opcoesDe } from '../../../components/Filtros.tsx';
import { PdfDialog } from '../../../components/PdfDialog.tsx';
import { Modal, useClasseCorpo, useMovel } from '../../../components/ui.tsx';
import { decodificarFiltro } from '../../../util.ts';
import { useCurso } from '../../../plataforma/configCurso.tsx';

type Dist = 'auto' | 'materia' | 'assunto' | 'area';
const MODOS = [
  { v: 'prova', t: 'Modo prova', d: 'Sem respostas durante a resolução. Gabarito só depois de enviar.' },
  { v: 'estudo_imediato', t: 'Correção imediata', d: 'Mostra a resposta e a explicação assim que você responde.' },
  { v: 'estudo_selecao', t: 'Resposta ao pedir', d: 'Você escolhe a alternativa e clica em “Ver resposta”.' },
  { v: 'estudo_junto', t: 'Gabarito visível', d: 'Resposta e explicação aparecem junto com a questão.' },
] as const;
interface Estado {
  titulo: string; origem: 'todas' | 'real' | 'inedita' | 'mix'; propReal: number; total: number; dist: Dist;
  disciplinas: Disciplina[]; porMateria: Record<string, number>; porAssunto: Record<string, number>; porArea: Record<string, number>;
  anos: number[]; provas: string[]; dificuldades: string[]; distDificuldade: boolean; porDificuldade: Record<string, number>;
  situacao: Situacao[]; incluirDependentes: boolean; tipos: ('me' | 'ce')[];
  modo: string; cronometro: boolean; limite: number | null; permitirPausa: boolean; ordem: 'agrupada' | 'aleatoria' | 'prova';
}

const inicialBase: Omit<Estado, 'disciplinas' | 'porMateria'> = {
  titulo: 'Meu simulado', origem: 'todas', propReal: 50, total: 20, dist: 'materia', porAssunto: {}, porArea: {},
  anos: [], provas: [], dificuldades: [], distDificuldade: false, porDificuldade: { 'Fácil': 6, 'Médio': 8, 'Difícil': 6 }, situacao: [], incluirDependentes: true, tipos: [],
  modo: 'prova', cronometro: true, limite: null, permitirPausa: true, ordem: 'agrupada',
};

function Num({ v, set, max = 120, rotulo }: { v: number; set: (n: number) => void; max?: number; rotulo: string }) {
  return <input type="number" className="entrada" style={{ width: 84, textAlign: 'center' }} min={0} max={max} value={Number.isFinite(v) ? v : 0} aria-label={rotulo}
    onChange={e => set(Math.max(0, Math.min(max, Math.floor(Number(e.target.value) || 0))))} />;
}

export default function NovoSimulado() {
  const { questoes, textos, porId, toast } = useApp();
  const cfgCurso = useCurso();
  const todas = useMemo(() => cfgCurso.disciplinas.map(d => d.id), [cfgCurso]);
  const nomeD = (id: string) => cfgCurso.disciplinas.find(d => d.id === id)?.nome ?? id;
  const inicial: Estado = useMemo(() => ({ ...inicialBase, disciplinas: todas, porMateria: { ...cfgCurso.porMateriaInicial }, total: Object.values(cfgCurso.porMateriaInicial).reduce((a, b) => a + b, 0) }), [cfgCurso, todas]);
  const PRESETS = cfgCurso.modelos.map(m => ({ nome: m.nome, d: m.descricao, cfg: () => m.cfg as Partial<Estado> }));
  const movel = useMovel();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [s, setS] = useState<Estado>(inicial);
  const [manual, setManual] = useState<string[] | null>(null);
  const [previa, setPrevia] = useState<any>(null);
  const [verificando, setVerificando] = useState(false);
  const [criando, setCriando] = useState(false);
  const [pdf, setPdf] = useState<string[] | null>(null);
  const [modeloNome, setModeloNome] = useState<string | null>(null);
  const op = useMemo(() => opcoesDe(questoes), [questoes]);
  const temDoisTipos = useMemo(() => questoes.some(q => q.tipo === 'me') && questoes.some(q => q.tipo === 'ce'), [questoes]);
  const set = (p: Partial<Estado>) => setS(x => ({ ...x, ...p }));

  useEffect(() => {
    if (sp.get('manual')) { try { const ids = JSON.parse(sessionStorage.getItem('selecao-manual') ?? '[]'); if (ids.length) { setManual(ids); set({ titulo: 'Simulado com questões selecionadas', total: ids.length }); } } catch { /* */ } }
    const f = sp.get('f');
    if (f) { const fil = decodificarFiltro(f); set({ origem: (fil.origem as any) ?? 'todas', anos: fil.anos ?? [], situacao: fil.situacao ?? [], dist: 'auto', disciplinas: fil.disciplinas ?? todas }); }
    const m = sp.get('modelo');
    if (m) { try { const d = JSON.parse(sessionStorage.getItem('modelo-simulado') ?? 'null'); if (d) setS(x => ({ ...x, ...d })); } catch { /* */ } }
  }, []);

  const config: ConfigSimulado = useMemo(() => {
    if (manual) return { filtros: {}, total: manual.length, manual, ordem: s.ordem };
    const filtros: FiltroQuestoes = {
      origem: s.origem === 'mix' || s.origem === 'todas' ? 'todas' : s.origem,
      disciplinas: s.dist === 'materia' ? (Object.entries(s.porMateria).filter(([, n]) => n > 0).map(([k]) => k) as any) : s.disciplinas,
      anos: s.anos.length ? s.anos : undefined, provas: s.provas.length ? s.provas : undefined, dificuldades: !s.distDificuldade && s.dificuldades.length ? (s.dificuldades as any) : undefined,
      situacao: s.situacao.length ? s.situacao : undefined, incluirDependentes: s.incluirDependentes ? undefined : false,
      tipos: s.tipos.length ? s.tipos : undefined,
    };
    const cotas: ConfigSimulado['cotas'] = {};
    if (s.dist === 'materia') cotas.disciplina = Object.fromEntries(Object.entries(s.porMateria).filter(([, n]) => n > 0));
    if (s.dist === 'assunto') { cotas.assunto = Object.fromEntries(Object.entries(s.porAssunto).filter(([, n]) => n > 0)); filtros.assuntos = Object.keys(cotas.assunto); }
    if (s.dist === 'area') { cotas.area = Object.fromEntries(Object.entries(s.porArea).filter(([, n]) => n > 0)); filtros.disciplinas = undefined; }
    if (s.origem === 'mix') cotas.origem = distribuir(totalCalc(s), { real: s.propReal, inedita: 100 - s.propReal });
    if (s.distDificuldade) cotas.dificuldade = Object.fromEntries(Object.entries(s.porDificuldade).filter(([, n]) => n > 0));
    return { filtros, total: totalCalc(s), cotas, ordem: s.ordem, prioridade: cfgCurso.prioridade };
  }, [s, manual, cfgCurso]);

  // pré-visualização no servidor (mesmo algoritmo que cria o simulado)
  const tReq = useRef(0);
  useEffect(() => {
    const id = ++tReq.current; setVerificando(true);
    const t = setTimeout(() => {
      post('/api/simulados/previa', { ...config, seed: 1 }).then(r => { if (id === tReq.current) setPrevia(r); })
        .catch(e => { if (id === tReq.current) setPrevia({ ok: false, erro: e.message, detalhes: e.detalhes ?? [] }); })
        .finally(() => { if (id === tReq.current) setVerificando(false); });
    }, 350);
    return () => clearTimeout(t);
  }, [config]);

  const corpo = () => ({ titulo: s.titulo.trim() || 'Simulado', config, modo: s.modo, cronometro: s.cronometro, limiteMin: s.cronometro && s.limite ? s.limite : null, permitirPausa: s.permitirPausa });
  const criar = async () => {
    setCriando(true);
    try { const r = await post('/api/simulados', corpo()); nav(`/simulados/${r.id}`); }
    catch (e: any) { toast(e.message + (e.detalhes?.length ? ' ' + e.detalhes.join(' ') : ''), 'erro'); }
    finally { setCriando(false); }
  };
  const gerarPdf = async () => {
    try { const r = await post('/api/simulados/previa', config); if (!r.ok) throw new Error(r.erro); setPdf(r.ids); }
    catch (e: any) { toast(e.message, 'erro'); }
  };
  const salvarModelo = async () => {
    try { const { titulo, ...dados } = corpo(); await post('/api/salvos', { nome: modeloNome!.trim(), tipo: 'modelo', dados: { ...dados, editor: s } }); toast('Modelo salvo. Use-o em Simulados › Modelos.'); setModeloNome(null); }
    catch (e: any) { toast(e.message, 'erro'); }
  };

  const somaMat = Object.values(s.porMateria).reduce((a, b) => a + b, 0);
  const somaArea = Object.values(s.porArea).reduce((a, b) => a + b, 0);
  const somaAss = Object.values(s.porAssunto).reduce((a, b) => a + b, 0);
  const somaDif = Object.values(s.porDificuldade).reduce((a, b) => a + b, 0);
  const total = totalCalc(s);
  const dispAssunto = (a: string) => questoes.filter(q => isSimulavel(q) && q.assunto === a && (s.origem === 'todas' || s.origem === 'mix' || q.origem === s.origem)).length;

  return (
    <>
      <AcaoFixa ativa={movel} />
      <div className="cabecalho-pagina">
        <div><span className="sobretitulo">Simulados</span><h1>Montar simulado</h1><p>Escolha exatamente o que quer treinar. A composição é conferida no servidor e você vê na hora se há questões suficientes.</p></div>
      </div>
      {!manual && (
        <div className="grade g-4" style={{ marginBottom: 18 }}>
          {PRESETS.map(p => <button key={p.nome} className="cartao cartao-questao" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => setS({ ...inicial, ...p.cfg() })}><Wand2 size={18} color="var(--latao)" /><strong>{p.nome}</strong><span className="mini suave">{p.d}</span></button>)}
        </div>
      )}
      <div className="resolver aside-320">
        <div className="coluna" style={{ gap: 16 }}>
          {manual ? (
            <section className="cartao pad"><h3>Questões selecionadas</h3><p className="suave pequeno">{manual.length} questões escolhidas no banco. Ordem e modo de resolução podem ser ajustados abaixo.</p>
              <div className="chips">{manual.slice(0, 40).map(id => <span key={id} className="etiqueta">{id}</span>)}{manual.length > 40 && <span className="etiqueta">+{manual.length - 40}</span>}</div></section>
          ) : (
            <>
              <section className="cartao pad">
                <h3 style={{ marginBottom: 12 }}>1. Origem das questões</h3>
                <div className="chips">{([['todas', 'Reais e inéditas (livre)'], ['mix', 'Misturar em proporção'], ['real', 'Só reais'], ['inedita', 'Só inéditas']] as const).map(([v, r]) => <button key={v} className="chip" aria-pressed={s.origem === v} onClick={() => set({ origem: v })}>{r}</button>)}</div>
                {s.origem === 'mix' && (
                  <div style={{ marginTop: 14 }}>
                    <label className="rotulo" htmlFor="prop">Reais: {s.propReal}% · Inéditas: {100 - s.propReal}%</label>
                    <input id="prop" type="range" min={0} max={100} step={5} value={s.propReal} onChange={e => set({ propReal: Number(e.target.value) })} style={{ width: '100%' }} />
                    <span className="ajuda">Com {total} questões: {Object.entries(distribuir(total, { real: s.propReal, inedita: 100 - s.propReal })).map(([k, v]) => `${v} ${k === 'real' ? 'reais' : 'inéditas'}`).join(' e ')}.</span>
                  </div>
                )}
              </section>
              <section className="cartao pad">
                <h3 style={{ marginBottom: 12 }}>2. Quantidade e composição</h3>
                <div className="chips" style={{ marginBottom: 14 }}>{([...(cfgCurso.areas ? [['area', 'Por área do edital']] : []), ['materia', 'Por matéria'], ['assunto', 'Por assunto'], ['auto', 'Só o total']] as [Dist, string][]).map(([v, r]) => <button key={v} className="chip" aria-pressed={s.dist === v} onClick={() => set({ dist: v, ...(v === 'area' && !Object.keys(s.porArea).length && cfgCurso.areas ? { porArea: Object.fromEntries(cfgCurso.areas.map(a => [a.id, Math.round(a.itens / 4)])) } : {}) })}>{r}</button>)}</div>
                {s.dist === 'area' && cfgCurso.areas && (
                  <div className="coluna">
                    {cfgCurso.areas.map(a => <div key={a.id} className="linha"><Num v={s.porArea[a.id] ?? 0} set={n => set({ porArea: { ...s.porArea, [a.id]: n } })} rotulo={`Itens de ${a.nome}`} /><span>{a.nome}<span className="mini suave"> · {a.itens} na prova</span></span></div>)}
                    <span className="pequeno">Total: <strong>{somaArea}</strong></span>
                    <span className="ajuda">Cada área reúne todas as matérias que a banca agrupa nela no edital.</span>
                  </div>
                )}
                {s.dist === 'auto' && (
                  <div className="linha"><Num v={s.total} set={n => set({ total: n })} rotulo="Total de questões" /><span className="pequeno">questões de</span>
                    {todas.map(d => <button key={d} className="chip" aria-pressed={s.disciplinas.includes(d)} onClick={() => set({ disciplinas: s.disciplinas.includes(d) ? s.disciplinas.filter(x => x !== d) : [...s.disciplinas, d] })}>{nomeD(d)}</button>)}</div>
                )}
                {s.dist === 'materia' && (
                  <div className="coluna">
                    {todas.map(d => <div key={d} className="linha"><Num v={s.porMateria[d] ?? 0} set={n => set({ porMateria: { ...s.porMateria, [d]: n } })} rotulo={`Questões de ${nomeD(d)}`} /><span>{nomeD(d)}</span></div>)}
                    <span className="pequeno">Total: <strong>{somaMat}</strong></span>
                  </div>
                )}
                {s.dist === 'assunto' && (
                  <div className="coluna" style={{ gap: 14 }}>
                    {todas.map(d => (
                      <div key={d}>
                        <div className="mini suave" style={{ marginBottom: 6, fontWeight: 700 }}>{nomeD(d).toUpperCase()}</div>
                        <div className="grade g-2" style={{ gap: 8 }}>
                          {(op.assuntos[d] ?? []).map(a => (
                            <div key={a} className="linha" style={{ gap: 8, flexWrap: 'nowrap' }}>
                              <Num v={s.porAssunto[a] ?? 0} set={n => set({ porAssunto: { ...s.porAssunto, [a]: n } })} max={dispAssunto(a)} rotulo={`Questões de ${a}`} />
                              <span className="pequeno" style={{ lineHeight: 1.25 }}>{a}<div className="mini suave">{dispAssunto(a)} disponíveis</div></span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                    <span className="pequeno">Total: <strong>{somaAss}</strong></span>
                  </div>
                )}
              </section>
              <section className="cartao pad">
                <h3 style={{ marginBottom: 12 }}>3. Filtros e dificuldade</h3>
                <div className="coluna" style={{ gap: 14 }}>
                  <div><span className="rotulo">Anos das provas (vazio = todos)</span>
                    <div className="chips" style={{ marginTop: 6 }}>{op.anos.map(a => <button key={a} className="chip" style={{ fontSize: 12.5, padding: '5px 10px' }} aria-pressed={s.anos.includes(a)} onClick={() => set({ anos: s.anos.includes(a) ? s.anos.filter(x => x !== a) : [...s.anos, a] })}>{a}</button>)}</div></div>
                  {op.provas.length > op.anos.length && (
                    <div><span className="rotulo">Provas (vazio = todas)</span>
                      <div className="chips" style={{ marginTop: 6 }}>{op.provas.map(p => <button key={p} className="chip" style={{ fontSize: 12.5, padding: '5px 10px' }} aria-pressed={s.provas.includes(p)} onClick={() => set({ provas: s.provas.includes(p) ? s.provas.filter(x => x !== p) : [...s.provas, p] })}>{p}</button>)}</div>
                      <span className="ajuda">Inéditas entram junto com a prova em que se baseiam.</span></div>
                  )}
                  <div><span className="rotulo">Dificuldade</span>
                    <div className="chips" style={{ marginTop: 6 }}>
                      <button className="chip" aria-pressed={!s.distDificuldade && !s.dificuldades.length} onClick={() => set({ distDificuldade: false, dificuldades: [] })}>Qualquer</button>
                      {DIFICULDADES.map(d => <button key={d} className="chip" aria-pressed={!s.distDificuldade && s.dificuldades.includes(d)} onClick={() => set({ distDificuldade: false, dificuldades: s.dificuldades.includes(d) ? s.dificuldades.filter(x => x !== d) : [...s.dificuldades, d] })}>{d}</button>)}
                      <button className="chip" aria-pressed={s.distDificuldade} onClick={() => set({ distDificuldade: !s.distDificuldade, porDificuldade: distribuir(total, { 'Fácil': 3, 'Médio': 4, 'Difícil': 3 }) })}>Distribuir quantidades</button>
                    </div>
                    {s.distDificuldade && <div className="linha" style={{ marginTop: 10 }}>{DIFICULDADES.map(d => <span key={d} className="linha" style={{ gap: 6 }}><Num v={s.porDificuldade[d] ?? 0} set={n => set({ porDificuldade: { ...s.porDificuldade, [d]: n } })} rotulo={`Questões ${d}`} />{d}</span>)}<span className="pequeno">= {somaDif} {somaDif !== total && <span style={{ color: 'var(--erro)' }}>(precisa somar {total})</span>}</span></div>}
                  </div>
                  {temDoisTipos && <div><span className="rotulo">Formato da questão</span>
                    <div className="chips" style={{ marginTop: 6 }}>
                      <button className="chip" aria-pressed={!s.tipos.length} onClick={() => set({ tipos: [] })}>Todos</button>
                      <button className="chip" aria-pressed={s.tipos.length === 1 && s.tipos[0] === 'me'} onClick={() => set({ tipos: ['me'] })}>Múltipla escolha</button>
                      <button className="chip" aria-pressed={s.tipos.length === 1 && s.tipos[0] === 'ce'} onClick={() => set({ tipos: ['ce'] })}>Certo ou errado</button>
                    </div></div>}
                  <div><span className="rotulo">Situação (vazio = todas)</span>
                    <div className="chips" style={{ marginTop: 6 }}>{([['nao_respondidas', 'Ainda não respondidas'], ['respondidas', 'Já respondidas'], ['acertadas', 'Acertadas antes'], ['erradas', 'Erradas antes'], ['favoritas', 'Favoritas']] as const).map(([v, r]) => <button key={v} className="chip" aria-pressed={s.situacao.includes(v)} onClick={() => set({ situacao: s.situacao.includes(v) ? s.situacao.filter(x => x !== v) : [...s.situacao, v] })}>{r}</button>)}</div></div>
                  <label className="linha pequeno" style={{ gap: 8 }}><input type="checkbox" checked={s.incluirDependentes} onChange={e => set({ incluirDependentes: e.target.checked })} />Incluir questões que exigem consultar a prova original</label>
                </div>
              </section>
            </>
          )}
          <section className="cartao pad">
            <h3 style={{ marginBottom: 12 }}>{manual ? '2' : '4'}. Como resolver</h3>
            <div className="grade g-2" style={{ gap: 10 }}>
              {MODOS.map(m => (
                <button key={m.v} className="cartao cartao-questao" style={{ textAlign: 'left', cursor: 'pointer', borderColor: s.modo === m.v ? 'var(--naval-2)' : undefined, background: s.modo === m.v ? 'var(--naval-claro)' : undefined }} aria-pressed={s.modo === m.v} onClick={() => set({ modo: m.v })}>
                  <strong>{m.t}</strong><span className="mini suave">{m.d}</span>
                </button>
              ))}
            </div>
            <div className="linha" style={{ marginTop: 14, gap: 18 }}>
              <label className="linha pequeno" style={{ gap: 8 }}><input type="checkbox" checked={s.cronometro} onChange={e => set({ cronometro: e.target.checked })} /><Hourglass size={15} />Cronômetro</label>
              {s.cronometro && <label className="linha pequeno" style={{ gap: 8 }}>Tempo limite <input type="number" className="entrada" style={{ width: 80 }} min={1} max={600} value={s.limite ?? ''} placeholder="—" onChange={e => set({ limite: e.target.value ? Math.max(1, Math.min(600, Number(e.target.value))) : null })} /> min</label>}
              <label className="linha pequeno" style={{ gap: 8 }}><input type="checkbox" checked={s.permitirPausa} onChange={e => set({ permitirPausa: e.target.checked })} />Permitir pausar</label>
            </div>
            <div className="campo" style={{ marginTop: 14 }}><span className="rotulo">Ordem</span>
              <div className="chips">{([['agrupada', cfgCurso.rotuloOrdemAgrupada], ['aleatoria', 'Aleatória'], ['prova', 'Por prova e número']] as const).map(([v, r]) => <button key={v} className="chip" aria-pressed={s.ordem === v} onClick={() => set({ ordem: v })}>{r}</button>)}</div></div>
          </section>
        </div>

        <aside className="cartao pad painel-nav coluna" style={{ gap: 14 }}>
          <div className="campo"><label htmlFor="tit">Nome do simulado</label><input id="tit" className="entrada" value={s.titulo} maxLength={80} onChange={e => set({ titulo: e.target.value })} /></div>
          <div className="linha entre"><span className="suave pequeno">Questões</span><span className="numero" style={{ fontSize: 28 }}>{total}</span></div>
          <div aria-live="polite">
            {verificando && !previa ? <p className="pequeno suave">Verificando…</p> : previa?.ok ? (
              <div className="feedback ok" style={{ marginTop: 0 }}><CheckCircle2 size={18} /><div className="corpo pequeno"><strong>Composição possível.</strong><div className="mini">{previa.disponiveis} questões atendem aos filtros.</div></div></div>
            ) : previa ? (
              <div className="feedback nok" style={{ marginTop: 0 }}><AlertTriangle size={18} /><div className="corpo pequeno"><strong>{previa.erro}</strong>{previa.detalhes?.map((d: string, i: number) => <div key={i} className="mini">{d}</div>)}</div></div>
            ) : null}
          </div>
          {!movel && <button className="btn btn-primario btn-g" disabled={!previa?.ok || criando || verificando} onClick={criar}><ClipboardList size={17} />{criando ? 'Criando…' : 'Começar simulado'}</button>}
          <button className="btn btn-sec" disabled={!previa?.ok} onClick={gerarPdf}><FileDown size={16} />Gerar PDF sem resolver</button>
          {!manual && <button className="btn btn-fantasma" onClick={() => setModeloNome(s.titulo)}><Save size={16} />Salvar como modelo</button>}
          <p className="mini suave" style={{ margin: 0 }}>Questões anuladas, sem gabarito ou de redação não entram em simulados. Nenhuma questão se repete no mesmo simulado.</p>
        </aside>
      </div>
      {movel && (
        <div className="acao-fixa">
          <div className="resumo"><div className="numero" style={{ fontSize: 22, lineHeight: 1 }}>{total} <span className="mini suave" style={{ fontFamily: 'var(--sans)' }}>questões</span></div>
            <div className="mini" style={{ color: previa?.ok ? 'var(--certo)' : previa ? 'var(--erro)' : 'var(--suave)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{verificando && !previa ? 'Verificando…' : previa?.ok ? 'Composição possível' : previa ? 'Ajuste a composição' : ''}</div></div>
          <button className="btn btn-primario" disabled={!previa?.ok || criando || verificando} onClick={criar}><ClipboardList size={17} />{criando ? 'Criando…' : 'Começar simulado'}</button>
        </div>
      )}
      {pdf && <PdfDialog aberto onFechar={() => setPdf(null)} questoes={pdf.map(i => porId.get(i)!)} textos={textos} tituloPadrao={s.titulo} />}
      <Modal titulo="Salvar como modelo" aberto={modeloNome !== null} onFechar={() => setModeloNome(null)} rodape={<><button className="btn btn-fantasma" onClick={() => setModeloNome(null)}>Cancelar</button><button className="btn btn-primario" disabled={!modeloNome?.trim()} onClick={salvarModelo}>Salvar</button></>}>
        <p className="pequeno suave" style={{ marginTop: 0 }}>Um modelo guarda a composição e o modo. Cada vez que você o usar, novas questões são sorteadas seguindo as mesmas regras.</p>
        <div className="campo"><label htmlFor="mn">Nome</label><input id="mn" className="entrada" value={modeloNome ?? ''} maxLength={60} onChange={e => setModeloNome(e.target.value)} /></div>
      </Modal>
    </>
  );
}

function totalCalc(s: Estado) {
  if (s.dist === 'materia') return Object.values(s.porMateria).reduce((a, b) => a + b, 0);
  if (s.dist === 'assunto') return Object.values(s.porAssunto).reduce((a, b) => a + b, 0);
  if (s.dist === 'area') return Object.values(s.porArea).reduce((a, b) => a + b, 0);
  return s.total;
}

function AcaoFixa({ ativa }: { ativa: boolean }) { useClasseCorpo('com-acao-fixa', ativa); return null; }
