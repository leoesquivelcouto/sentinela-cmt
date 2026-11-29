import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from '../../../plataforma/navegacao.tsx';
import { ArrowRight, BookOpen, CalendarCheck, ClipboardList, Flame, FolderOpen, Lightbulb, PlayCircle, Repeat, Target, Trophy } from 'lucide-react';
import { useApp } from '../../../store.tsx';
import { get } from '../../../api.ts';
import { Anel, BarrasH, Calendario } from '../../../components/charts.tsx';
import { Barra, Carregando, Contador, Metrica, Vazio, dataHora, pct, plural } from '../../../components/ui.tsx';
import { codificarFiltro, hojeLocal, NOME_MODO } from '../../../util.ts';
import { isSimulavel } from '../../../../../shared/types.ts';
import { useCurso } from '../../../plataforma/configCurso.tsx';

export default function Painel() {
  const { usuario, questoes, progresso } = useApp();
  const cfg = useCurso();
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
  const progressoDisc = useMemo(() => cfg.disciplinas.map(({ id: d, nome }, i) => {
    const total = simulaveis.filter(q => q.disciplina === d).length;
    const feitas = simulaveis.filter(q => q.disciplina === d && progresso.ultimo[q.id] !== undefined).length;
    return { d, nome, total, feitas, latao: i % 2 === 0 };
  }).filter(p => p.total > 0), [simulaveis, progresso, cfg]);

  if (erro) return <Vazio icone={<Lightbulb />} titulo="Não foi possível carregar o painel">{erro}</Vazio>;
  if (!est || !pref || !sims) return <Carregando />;
  const hoje = dias[hojeLocal()] ?? 0;
  const andamento = sims.find(s => s.status === 'andamento');
  const finalizados = sims.filter(s => s.status === 'finalizado').slice(0, 5);
  const semana = sims.filter(s => s.status === 'finalizado' && Date.now() - new Date(s.finalizadoEm).getTime() < 7 * 86400000).length;
  const hora = new Date().getHours();
  const saud = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';

  const metaPct = pref.metaDiaria ? hoje / pref.metaDiaria : 0;
  const primeiro = usuario?.nome.split(' ')[0];

  return (
    <>
      <section className="cartao noite heroi">
        <div>
          <span className="sobretitulo">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <h1>{saud}, <em>{primeiro}</em>.</h1>
          <p>{est.tentativas === 0 ? 'Comece respondendo algumas questões ou monte seu primeiro simulado. Seu progresso aparece aqui.' : `Você já respondeu ${plural(est.distintas, 'questão diferente', 'questões diferentes')}, com ${pct(est.aproveitamento)} de aproveitamento.`}</p>
          <div className="heroi-acoes">
            <Link to="/simulados/novo" className="btn btn-latao btn-g"><ClipboardList size={18} />Montar simulado</Link>
            <Link to="/questoes" className="btn btn-sec btn-g"><BookOpen size={18} />Praticar</Link>
          </div>
        </div>
        <div className="heroi-meta">
          <Anel valor={metaPct} tamanho={92} espessura={9} cor="var(--latao-2)" />
          <div>
            <div className="mini" style={{ color: 'var(--noite-suave)', fontWeight: 700, letterSpacing: '.04em' }}><Target size={13} style={{ verticalAlign: -2 }} /> Meta de hoje</div>
            <div className="numero" style={{ fontSize: 30, color: '#fffaf0', lineHeight: 1.1 }}>{hoje}<span style={{ fontSize: 16, color: 'var(--noite-suave)' }}> / {pref.metaDiaria}</span></div>
            <div className="linha" style={{ gap: 8, marginTop: 6 }}>
              <span className="divisas" aria-hidden>{Array.from({ length: 7 }, (_, i) => <i key={i} className={i < Math.min(7, est.sequencia) ? 'on' : ''} />)}</span>
              <span className="mini" style={{ color: 'var(--noite-suave)' }}><Flame size={12} style={{ verticalAlign: -2 }} /> {plural(est.sequencia, 'dia', 'dias')}</span>
            </div>
          </div>
        </div>
      </section>

      {andamento && (
        <div className="cartao faixa pad linha entre banner" style={{ marginBottom: 16, borderColor: 'color-mix(in srgb, var(--latao) 40%, transparent)', background: 'var(--latao-claro)' }}>
          <div className="linha" style={{ flexWrap: 'nowrap', minWidth: 0, flex: 1 }}><span className="icone-caixa" style={{ background: 'var(--superficie)' }}><PlayCircle size={20} /></span><div style={{ minWidth: 0 }}><strong style={{ display: 'block' }}>Simulado em andamento: {andamento.titulo}</strong><div className="mini suave">{NOME_MODO[andamento.modo]} · {andamento.total} questões · iniciado {dataHora(andamento.criadoEm)}</div></div></div>
          <button className="btn btn-latao" onClick={() => nav(`/simulados/${andamento.id}`)}>Continuar<ArrowRight size={16} /></button>
        </div>
      )}

      <div className="metricas">
        <Metrica rotulo="Respondidas" icone={<CalendarCheck size={14} />} valor={est.distintas} detalhe={`de ${simulaveis.length.toLocaleString('pt-BR')} · ${est.acertos} acertos`}>
          <div style={{ marginTop: 12 }}><Barra pct={est.distintas / Math.max(1, simulaveis.length)} /></div>
        </Metrica>
        <Metrica rotulo="Aproveitamento" icone={<Trophy size={14} />} valor={est.tentativas ? <Contador valor={est.aproveitamento * 100} formato={n => `${Math.round(n)}%`} /> : '—'} detalhe={est.tentativas ? plural(est.tentativas, 'tentativa') : 'Sem respostas ainda'} />
        <Metrica rotulo="Para revisar" icone={<Repeat size={14} />} valor={est.revisaoPendentes} detalhe={est.revisaoPendentes ? <Link to="/revisao">Abrir caderno de erros</Link> : 'Nada pendente hoje'} />
        <Metrica rotulo="Banco" icone={<BookOpen size={14} />} valor={questoes.length.toLocaleString('pt-BR')} detalhe={`${questoes.filter(q => q.origem === 'real').length} reais · ${questoes.filter(q => q.origem === 'inedita').length} inéditas`} />
      </div>

      <div className="grade g-split" style={{ marginTop: 16 }}>
        <section className="cartao pad faixa">
          <div className="cartao-titulo"><h3><Lightbulb size={18} color="var(--latao)" />Recomendado para você</h3></div>
          {est.recomendacoes.length === 0 ? <p className="suave pequeno" style={{ margin: 0 }}>Responda algumas questões para receber recomendações com base nos seus erros e acertos.</p> : (
            <div className="lista">
              {est.recomendacoes.map((r: any, i: number) => (
                <button key={i} className="lista-item" onClick={() => nav(r.tipo === 'revisao' ? '/revisao' : `/questoes?f=${codificarFiltro({ ...(r.filtro ?? {}), situacao: r.tipo === 'novo' ? ['nao_respondidas'] : undefined })}`)}>
                  <span className="icone-caixa">{r.tipo === 'revisao' ? <Repeat size={17} /> : r.tipo === 'novo' ? <BookOpen size={17} /> : <Target size={17} />}</span>
                  <span style={{ flex: 1, minWidth: 0 }}><strong>{r.titulo}</strong><div className="mini suave">{r.detalhe}</div></span>
                  <ArrowRight size={16} className="suave" />
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="cartao pad">
          <div className="cartao-titulo"><h3>Progresso por matéria</h3><Link to="/desempenho" className="mini">Ver tudo</Link></div>
          <div className="coluna" style={{ gap: progressoDisc.length > 3 ? 12 : 18 }}>
            {progressoDisc.map(p => {
              const ag = est.porDisciplina.find((x: any) => x.chave === p.d);
              return (
                <div key={p.d}>
                  <div className="linha entre pequeno" style={{ marginBottom: 8 }}><strong>{p.nome}</strong><span className="suave mini">{p.feitas} de {p.total} · {ag ? pct(ag.pct) : '—'} de acerto</span></div>
                  <Barra pct={p.feitas / p.total} tipo={p.latao ? 'latao' : undefined} />
                </div>
              );
            })}
          </div>
          <hr className="separador" />
          <div className="linha entre pequeno" style={{ marginBottom: 8 }}><span className="suave">Simulados nesta semana</span><strong className="numero">{semana} / {pref.metaSemanalSimulados}</strong></div>
          <Barra pct={pref.metaSemanalSimulados ? semana / pref.metaSemanalSimulados : 0} tipo="ok" />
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
                  <span className="numero" style={{ fontSize: 22, color: s.pontos / s.total >= .7 ? 'var(--certo)' : s.pontos / s.total < .5 ? 'var(--erro)' : 'var(--aviso)' }}>{pct(s.pontos / s.total)}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
        <section className="cartao pad">
          <div className="cartao-titulo"><h3>Atividade</h3><span className="mini suave">últimas 18 semanas</span></div>
          <Calendario dias={dias} />
          <hr className="separador" />
          <h4 style={{ fontFamily: 'var(--sans)', fontSize: 11, letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--suave)', marginBottom: 12 }}>Desempenho por matéria</h4>
          <BarrasH dados={est.porDisciplina.map((d: any) => ({ rotulo: d.rotulo, pct: d.pct, n: d.tentativas }))} vazio="Ainda sem respostas." />
          {ativ && ativ.simulados.length === 0 && est.tentativas === 0 && <p className="mini suave">Seu histórico de atividades aparecerá aqui.</p>}
        </section>
      </div>

      <div className="secao-titulo"><h2>Atalhos</h2></div>
      <section className="trilho">
        {[
          ...(cfg.extras ?? []).map(e => ({ to: e.to, t: e.rotulo, d: 'Estrutura da prova, conteúdo e o que mudou', i: e.icone })),
          { to: '/biblioteca', t: 'Provas e gabaritos', d: cfg.resumoBiblioteca, i: FolderOpen },
          { to: '/simulados/novo', t: 'Simulado sob medida', d: 'Matérias, assuntos e quantidades', i: ClipboardList },
          { to: '/questoes', t: 'Banco de questões', d: 'Filtre, pesquise e responda', i: BookOpen },
          { to: '/revisao', t: 'Caderno de erros', d: 'Revisão espaçada do que você errou', i: Repeat },
        ].map(a => (
          <Link key={a.to} to={a.to} className="cartao atalho"><span className="atalho-icone"><a.i size={20} /></span><strong>{a.t}</strong><span className="mini suave">{a.d}</span></Link>
        ))}
      </section>
    </>
  );
}
