import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarCheck, ClipboardList, Flame, FolderOpen, Lightbulb, PlayCircle, Repeat, Target, Trophy } from 'lucide-react';
import { useApp } from '../store.tsx';
import { get } from '../api.ts';
import { Anel, BarrasH, Calendario } from '../components/charts.tsx';
import { Barra, Carregando, Metrica, Vazio, dataHora, pct, plural } from '../components/ui.tsx';
import { codificarFiltro, hojeLocal, NOME_MODO } from '../util.ts';
import { isSimulavel } from '../../../shared/types.ts';

export default function Painel() {
  const { usuario, questoes, progresso } = useApp();
  const nav = useNavigate();
  const [est, setEst] = useState<any>(null);
  const [ativ, setAtiv] = useState<any>(null);
  const [pref, setPref] = useState<any>(null);
  const [sims, setSims] = useState<any[] | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    Promise.all([get('/api/estatisticas'), get('/api/atividade'), get('/api/preferencias'), get('/api/simulados')])
      .then(([e, a, p, s]) => { setEst(e); setAtiv(a); setPref(p); setSims(s); }).catch(e => setErro(e.message));
  }, []);
  const dias = useMemo(() => {
    const m: Record<string, number> = {};
    for (const e of est?.evolucao ?? []) m[e.dia] = e.tentativas;
    return m;
  }, [est]);
  const simulaveis = useMemo(() => questoes.filter(isSimulavel), [questoes]);
  const progressoDisc = useMemo(() => (['LP', 'MA'] as const).map(d => {
    const total = simulaveis.filter(q => q.disciplina === d).length;
    const feitas = simulaveis.filter(q => q.disciplina === d && progresso.ultimo[q.id] !== undefined).length;
    return { d, total, feitas };
  }), [simulaveis, progresso]);

  if (erro) return <Vazio icone={<Lightbulb />} titulo="Não foi possível carregar o painel">{erro}</Vazio>;
  if (!est || !pref || !sims) return <Carregando />;
  const hoje = dias[hojeLocal()] ?? 0;
  const andamento = sims.find(s => s.status === 'andamento');
  const finalizados = sims.filter(s => s.status === 'finalizado').slice(0, 5);
  const semana = sims.filter(s => s.status === 'finalizado' && Date.now() - new Date(s.finalizadoEm).getTime() < 7 * 86400000).length;
  const hora = new Date().getHours();
  const saud = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';

  return (
    <>
      <div className="cabecalho-pagina">
        <div>
          <span className="sobretitulo">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <h1>{saud}, {usuario?.nome.split(' ')[0]}.</h1>
          <p>{est.tentativas === 0 ? 'Comece respondendo algumas questões ou monte seu primeiro simulado. Seu progresso aparece aqui.' : `Você já respondeu ${plural(est.distintas, 'questão diferente', 'questões diferentes')}, com ${pct(est.aproveitamento)} de aproveitamento.`}</p>
        </div>
        <div className="linha">
          <Link to="/questoes" className="btn btn-sec"><BookOpen size={16} />Praticar questões</Link>
          <Link to="/simulados/novo" className="btn btn-primario"><ClipboardList size={16} />Montar simulado</Link>
        </div>
      </div>

      {andamento && (
        <div className="cartao pad linha entre" style={{ marginBottom: 16, borderColor: 'var(--latao-2)', background: 'var(--latao-claro)' }}>
          <div className="linha"><PlayCircle size={22} color="var(--latao)" /><div><strong>Simulado em andamento: {andamento.titulo}</strong><div className="mini suave">{NOME_MODO[andamento.modo]} · {andamento.total} questões · iniciado {dataHora(andamento.criadoEm)}</div></div></div>
          <button className="btn btn-latao" onClick={() => nav(`/simulados/${andamento.id}`)}>Continuar<ArrowRight size={16} /></button>
        </div>
      )}

      <div className="grade g-4">
        <div className="cartao metrica linha" style={{ gap: 16 }}>
          <Anel valor={pref.metaDiaria ? hoje / pref.metaDiaria : 0} tamanho={86} espessura={9} cor="var(--latao-2)" />
          <div><div className="rotulo-m"><Target size={14} />Meta de hoje</div><div className="numero" style={{ fontSize: 24 }}>{hoje}<span className="suave" style={{ fontSize: 15 }}> / {pref.metaDiaria}</span></div><div className="detalhe"><Flame size={13} style={{ verticalAlign: -2 }} /> {plural(est.sequencia, 'dia', 'dias')} seguidos</div></div>
        </div>
        <Metrica rotulo="Questões disponíveis" icone={<BookOpen size={14} />} valor={questoes.length.toLocaleString('pt-BR')} detalhe={`${questoes.filter(q => q.origem === 'real').length} reais · ${questoes.filter(q => q.origem === 'inedita').length} inéditas`} />
        <Metrica rotulo="Respondidas" icone={<CalendarCheck size={14} />} valor={est.distintas.toLocaleString('pt-BR')} detalhe={`${plural(est.tentativas, 'tentativa')} · ${est.acertos} acertos`}>
          <div style={{ marginTop: 10 }}><Barra pct={est.distintas / Math.max(1, simulaveis.length)} /></div>
        </Metrica>
        <Metrica rotulo="Aproveitamento" icone={<Trophy size={14} />} valor={est.tentativas ? pct(est.aproveitamento) : '—'} detalhe={est.revisaoPendentes ? <Link to="/revisao">{plural(est.revisaoPendentes, 'questão', 'questões')} para revisar hoje</Link> : 'Nenhuma revisão pendente'} />
      </div>

      <div className="grade g-split" style={{ marginTop: 16 }}>
        <section className="cartao pad">
          <div className="cartao-titulo"><h3><Lightbulb size={18} color="var(--latao)" />Recomendações para você</h3></div>
          {est.recomendacoes.length === 0 ? <p className="suave pequeno">Responda algumas questões para receber recomendações com base nos seus erros e acertos.</p> : (
            <div className="lista">
              {est.recomendacoes.map((r: any, i: number) => (
                <button key={i} className="lista-item" onClick={() => nav(r.tipo === 'revisao' ? '/revisao' : `/questoes?f=${codificarFiltro({ ...(r.filtro ?? {}), situacao: r.tipo === 'novo' ? ['nao_respondidas'] : undefined })}`)}>
                  <span className="icone-vazio" style={{ width: 36, height: 36, borderRadius: 10, display: 'grid', placeItems: 'center', background: 'var(--superficie-2)', border: '1px solid var(--linha)', flex: 'none' }}>{r.tipo === 'revisao' ? <Repeat size={17} /> : r.tipo === 'novo' ? <BookOpen size={17} /> : <Target size={17} />}</span>
                  <span style={{ flex: 1 }}><strong>{r.titulo}</strong><div className="mini suave">{r.detalhe}</div></span>
                  <ArrowRight size={16} className="suave" />
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="cartao pad">
          <div className="cartao-titulo"><h3>Progresso por matéria</h3><Link to="/desempenho" className="mini">Ver tudo</Link></div>
          <div className="coluna" style={{ gap: 16 }}>
            {progressoDisc.map(p => {
              const ag = est.porDisciplina.find((x: any) => x.chave === p.d);
              return (
                <div key={p.d}>
                  <div className="linha entre pequeno"><strong>{p.d === 'LP' ? 'Português' : 'Matemática'}</strong><span className="suave">{p.feitas} de {p.total} · {ag ? pct(ag.pct) : '—'} de acerto</span></div>
                  <div style={{ marginTop: 6 }}><Barra pct={p.feitas / p.total} tipo={p.d === 'LP' ? 'latao' : undefined} /></div>
                </div>
              );
            })}
          </div>
          <hr className="separador" />
          <div className="linha entre pequeno"><span className="suave">Simulados nesta semana</span><strong>{semana} / {pref.metaSemanalSimulados}</strong></div>
          <div style={{ marginTop: 6 }}><Barra pct={pref.metaSemanalSimulados ? semana / pref.metaSemanalSimulados : 0} tipo="ok" /></div>
        </section>
      </div>

      <div className="grade g-2" style={{ marginTop: 16 }}>
        <section className="cartao pad">
          <div className="cartao-titulo"><h3>Últimos simulados</h3><Link to="/simulados" className="mini">Todos</Link></div>
          {finalizados.length === 0 ? <Vazio icone={<ClipboardList />} titulo="Nenhum simulado concluído" acao={<Link className="btn btn-sec btn-p" to="/simulados/novo">Montar o primeiro</Link>} /> : (
            <div className="lista">
              {finalizados.map(s => (
                <Link key={s.id} to={`/simulados/${s.id}`} className="lista-item">
                  <span style={{ flex: 1, minWidth: 0 }}><strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.titulo}</strong><span className="mini suave">{dataHora(s.finalizadoEm)} · {s.total} questões</span></span>
                  <span className="numero" style={{ fontSize: 20, color: s.pontos / s.total >= .7 ? 'var(--certo)' : s.pontos / s.total < .5 ? 'var(--erro)' : 'var(--aviso)' }}>{pct(s.pontos / s.total)}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
        <section className="cartao pad">
          <div className="cartao-titulo"><h3>Atividade</h3><span className="mini suave">últimas 18 semanas</span></div>
          <Calendario dias={dias} />
          <hr className="separador" />
          <h4 style={{ fontFamily: 'var(--sans)', fontSize: 13, marginBottom: 10 }}>Desempenho por matéria</h4>
          <BarrasH dados={est.porDisciplina.map((d: any) => ({ rotulo: d.rotulo, pct: d.pct, n: d.tentativas }))} vazio="Ainda sem respostas." />
          {ativ && ativ.simulados.length === 0 && est.tentativas === 0 && <p className="mini suave">Seu histórico de atividades aparecerá aqui.</p>}
        </section>
      </div>

      <section style={{ marginTop: 16 }} className="grade g-4">
        {[
          { to: '/biblioteca', t: 'Provas e gabaritos', d: '14 provas oficiais para ver e baixar', i: FolderOpen },
          { to: '/simulados/novo', t: 'Simulado personalizado', d: 'Escolha matérias, assuntos e quantidades', i: ClipboardList },
          { to: '/questoes', t: 'Banco de questões', d: 'Filtre, pesquise e responda', i: BookOpen },
          { to: '/revisao', t: 'Caderno de erros', d: 'Revisão espaçada do que você errou', i: Repeat },
        ].map(a => (
          <Link key={a.to} to={a.to} className="cartao cartao-questao"><a.i size={20} color="var(--latao)" /><strong>{a.t}</strong><span className="mini suave">{a.d}</span></Link>
        ))}
      </section>
    </>
  );
}
