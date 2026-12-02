import { semMarcas } from '../../../../../shared/marcas.ts';
import { useEffect, useState } from 'react';
import { Link } from '../../../plataforma/navegacao.tsx';
import { BarChart3, Clock, Download, Target, TrendingDown, TrendingUp, Trophy } from 'lucide-react';
import { useApp } from '../../../store.tsx';
import { get } from '../../../api.ts';
import { exportarHistorico } from '../../../backend.ts';
import { BarrasH, Evolucao } from '../../../components/charts.tsx';
import { Carregando, Metrica, SeloOrigem, Vazio, dataCurta, duracao, pct } from '../../../components/ui.tsx';
import { codificarFiltro } from '../../../util.ts';

import { nomeDisc, useCurso } from '../../../plataforma/configCurso.tsx';

export default function Desempenho() {
  const { porId } = useApp();
  const cfg = useCurso();
  const [e, setE] = useState<any>(null);
  const [erro, setErro] = useState('');
  const [assuntoDisc, setAssuntoDisc] = useState<string>(cfg.disciplinas[cfg.disciplinas.length > 2 ? 0 : cfg.disciplinas.length - 1].id);
  useEffect(() => { get('/api/estatisticas').then(setE).catch(x => setErro(x.message)); }, []);
  if (erro) return <Vazio icone={<BarChart3 />} titulo="Não foi possível carregar as estatísticas">{erro}</Vazio>;
  if (!e) return <Carregando />;
  if (!e.tentativas) return (
    <>
      <div className="cabecalho-pagina"><div><span className="sobretitulo">Acompanhar</span><h1>Desempenho</h1></div></div>
      <div className="cartao"><Vazio icone={<BarChart3 />} titulo="Ainda não há dados" acao={<Link to="/questoes" className="btn btn-primario">Começar a praticar</Link>}>As estatísticas são calculadas a partir das suas respostas. Responda questões ou faça um simulado para ver sua evolução.</Vazio></div>
    </>
  );
  const evol = e.evolucao.slice(-45).map((d: any) => ({ rotulo: dataCurta(d.dia + 'T12:00:00'), pct: d.pct, n: d.tentativas }));
  const assuntos = e.porAssunto.filter((a: any) => a.chave.startsWith(assuntoDisc + '|')).sort((a: any, b: any) => a.pct - b.pct);
  return (
    <>
      <div className="cabecalho-pagina">
        <div><span className="sobretitulo">Acompanhar</span><h1>Desempenho</h1><p>Calculado a partir de cada resposta registrada. Questões de certo/errado contam por item; anuladas não entram.</p></div>
        <div className="linha"><button className="btn btn-sec" onClick={() => exportarHistorico('csv')}><Download size={16} />Exportar CSV</button><button className="btn btn-fantasma" onClick={() => exportarHistorico('json')}>JSON</button></div>
      </div>
      <div className="grade g-4">
        <Metrica rotulo="Aproveitamento geral" icone={<Target size={14} />} valor={pct(e.aproveitamento)} detalhe={`${e.acertos} acertos e ${e.erros} erros`} />
        <Metrica rotulo="Respostas registradas" icone={<BarChart3 size={14} />} valor={e.tentativas.toLocaleString('pt-BR')} detalhe={`${e.distintas} questões diferentes`} />
        <Metrica rotulo="Tempo médio por questão" icone={<Clock size={14} />} valor={duracao(e.tempoMedioMs)} detalhe="considerando respostas com tempo medido" />
        <Metrica rotulo="Acertando agora" icone={<Trophy size={14} />} valor={pct(e.ultimasCertas / Math.max(1, e.distintas))} detalhe={`${e.ultimasCertas} questões certas na última tentativa`} />
      </div>
      <section className="cartao pad" style={{ marginTop: 16 }}>
        <div className="cartao-titulo"><h3>Evolução diária</h3><span className="mini suave">linha: aproveitamento · barras: volume</span></div>
        <Evolucao pontos={evol} />
      </section>
      <div className="grade g-3" style={{ marginTop: 16 }}>
        <section className="cartao pad"><h3 style={{ marginBottom: 12 }}>Por matéria</h3><BarrasH dados={e.porDisciplina.map((d: any) => ({ rotulo: d.rotulo, pct: d.pct, n: d.tentativas }))} /></section>
        <section className="cartao pad"><h3 style={{ marginBottom: 12 }}>Reais × inéditas</h3><BarrasH dados={e.porOrigem.map((d: any) => ({ rotulo: d.rotulo, pct: d.pct, n: d.tentativas }))} /></section>
        <section className="cartao pad"><h3 style={{ marginBottom: 12 }}>Por dificuldade</h3><BarrasH dados={['Fácil', 'Médio', 'Difícil'].map(k => e.porDificuldade.find((d: any) => d.chave === k)).filter(Boolean).map((d: any) => ({ rotulo: d.rotulo, pct: d.pct, n: d.tentativas }))} /></section>
      </div>
      <div className="grade g-2" style={{ marginTop: 16 }}>
        <section className="cartao pad">
          <div className="cartao-titulo"><h3>Por assunto</h3><div className="chips">{cfg.disciplinas.map(({ id: d, nome }) => <button key={d} className="chip" aria-pressed={assuntoDisc === d} onClick={() => setAssuntoDisc(d)}>{nome}</button>)}</div></div>
          <BarrasH dados={assuntos.map((a: any) => ({ rotulo: a.rotulo, pct: a.pct, n: a.tentativas }))} vazio="Sem respostas nesta matéria." />
        </section>
        <section className="cartao pad">
          <h3 style={{ marginBottom: 12 }}>Por ano da prova</h3>
          <BarrasH dados={e.porAno.map((d: any) => ({ rotulo: d.rotulo, pct: d.pct, n: d.tentativas }))} />
        </section>
      </div>
      <div className="grade g-2" style={{ marginTop: 16 }}>
        <section className="cartao pad">
          <h3 style={{ marginBottom: 6 }}><TrendingDown size={17} color="var(--erro)" /> Assuntos que pedem atenção</h3>
          <p className="mini suave" style={{ marginTop: 0 }}>Com pelo menos 3 respostas, do menor para o maior aproveitamento.</p>
          {e.dificuldades.length === 0 ? <p className="pequeno suave">Ainda não há dados suficientes.</p> : (
            <div className="lista">{e.dificuldades.map((a: any) => { const [disc, ass] = a.chave.split('|'); return (
              <Link key={a.chave} className="lista-item" to={`/questoes?f=${codificarFiltro({ disciplinas: [disc as any], assuntos: [ass] })}`}>
                <span style={{ flex: 1 }}>{ass}<div className="mini suave">{nomeDisc(cfg, disc)} · {a.tentativas} respostas</div></span>
                <span className="numero" style={{ color: a.pct < .5 ? 'var(--erro)' : 'var(--aviso)' }}>{pct(a.pct)}</span>
              </Link>); })}</div>
          )}
        </section>
        <section className="cartao pad">
          <h3 style={{ marginBottom: 6 }}>Questões que você mais erra</h3>
          <p className="mini suave" style={{ marginTop: 0 }}>Errada duas vezes ou mais.</p>
          {e.maisErradas.length === 0 ? <p className="pequeno suave">Nenhuma questão errada mais de uma vez. Muito bem!</p> : (
            <div className="lista">{e.maisErradas.map((m: any) => { const q = porId.get(m.id); return q && (
              <Link key={m.id} to={`/questoes/${m.id}`} className="lista-item"><SeloOrigem q={q} curto /><span className="pequeno" style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{q.assunto} — {semMarcas(q.enunciado).slice(0, 70)}</span><span className="etiqueta alerta">{m.erros} erros em {m.tentativas}</span></Link>); })}</div>
          )}
        </section>
      </div>
      <section className="cartao pad" style={{ marginTop: 16 }}>
        <h3 style={{ marginBottom: 12 }}>Histórico de simulados</h3>
        {e.simulados.length === 0 ? <p className="pequeno suave">Nenhum simulado concluído.</p> : (
          <>
            <Evolucao pontos={e.simulados.map((s: any) => ({ rotulo: dataCurta(s.finalizadoEm), pct: s.pct, n: s.total }))} altura={170} />
            <div className="grade g-2" style={{ marginTop: 14 }}>
              <div><h4 className="linha" style={{ fontFamily: 'var(--sans)', fontSize: 13, marginBottom: 8 }}><TrendingUp size={15} color="var(--certo)" />Melhores resultados</h4>
                {e.melhores.map((s: any) => <Link key={s.id} to={`/simulados/${s.id}`} className="linha entre pequeno" style={{ padding: '4px 0' }}><span>{s.titulo}</span><strong>{pct(s.pct)}</strong></Link>)}</div>
              <div><h4 className="linha" style={{ fontFamily: 'var(--sans)', fontSize: 13, marginBottom: 8 }}><TrendingDown size={15} color="var(--erro)" />Piores resultados</h4>
                {e.piores.map((s: any) => <Link key={s.id} to={`/simulados/${s.id}`} className="linha entre pequeno" style={{ padding: '4px 0' }}><span>{s.titulo}</span><strong>{pct(s.pct)}</strong></Link>)}</div>
            </div>
            {e.comparacoes.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <h4 style={{ fontFamily: 'var(--sans)', fontSize: 13, marginBottom: 8 }}>Comparação entre tentativas (mesmas questões)</h4>
                {e.comparacoes.map((c: any, i: number) => (
                  <div key={i} className="linha pequeno" style={{ padding: '6px 0', borderTop: '1px solid var(--linha)' }}>
                    <span style={{ flex: 1, minWidth: 160 }}>{c.titulo}</span>
                    {c.tentativas.map((t: any, j: number) => <Link key={t.id} to={`/simulados/${t.id}`} className="etiqueta">{j + 1}ª: {pct(t.pct)}</Link>)}
                    {c.tentativas.length > 1 && (() => { const d = c.tentativas.at(-1).pct - c.tentativas[0].pct; return <span style={{ color: d >= 0 ? 'var(--certo)' : 'var(--erro)', fontWeight: 700 }}>{d >= 0 ? '+' : ''}{Math.round(d * 100)} p.p.</span>; })()}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
