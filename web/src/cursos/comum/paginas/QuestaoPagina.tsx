import { semMarcas } from '../../../../../shared/marcas.ts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Link, useNavigate } from '../../../plataforma/navegacao.tsx';
import { ArrowLeft, ArrowRight, ChevronLeft, History, Link2, NotebookPen, RotateCcw, Send, Star } from 'lucide-react';
import { useApp } from '../../../store.tsx';
import { get, post } from '../../../api.ts';
import { QuestaoView } from '../../../components/Questao.tsx';
import { SeloOrigem, Vazio, dataHora, duracao, useClasseCorpo, useMovel } from '../../../components/ui.tsx';
import { isSimulavel, type Resposta } from '../../../../../shared/types.ts';
import { respostaCompleta } from '../../../../../shared/grading.ts';
import { SEQ_KEY } from './Questoes.tsx';

export default function QuestaoPagina({ contexto = 'pratica' }: { contexto?: 'pratica' | 'revisao' }) {
  const { id } = useParams();
  const { porId, textos, questoes, progresso, alternarFavorito, salvarAnotacao, registrarResultado, recarregarProgresso, toast } = useApp();
  const nav = useNavigate();
  const q = porId.get(id ?? '');
  const base = contexto === "revisao" ? "/revisao/" : "/questoes/";
  const [resposta, setResposta] = useState<Resposta>(null);
  const [revelado, setRevelado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [hist, setHist] = useState<any[]>([]);
  const [nota, setNota] = useState('');
  const inicio = useRef(Date.now());
  const movel = useMovel();
  const seq: string[] = useMemo(() => { try { return JSON.parse(sessionStorage.getItem(SEQ_KEY) ?? '[]'); } catch { return []; } }, [id]);
  const pos = seq.indexOf(id ?? '');
  const ant = pos > 0 ? seq[pos - 1] : null;
  const prox = pos >= 0 && pos < seq.length - 1 ? seq[pos + 1] : null;

  useEffect(() => {
    setResposta(null); setRevelado(false); inicio.current = Date.now();
    setNota(progresso.anotacoes[id ?? ''] ?? '');
    if (id) get(`/api/respostas/${id}`).then(setHist).catch(() => setHist([]));
  }, [id]);

  const relacionadas = useMemo(() => {
    if (!q) return [];
    const base = q.origem === 'real' ? q.id : q.baseId!;
    return questoes.filter(x => (x.id === base || x.baseId === base) && x.id !== q.id);
  }, [q, questoes]);

  const responder = async () => {
    if (!q || !isSimulavel(q) || resposta == null || enviando) return;
    if (q.tipo === 'ce' && !respostaCompleta(q, resposta) && !confirm('Alguns itens ficaram sem resposta. Enviar assim mesmo?')) return;
    setEnviando(true);
    try {
      const r = await post('/api/respostas', { questaoId: q.id, resposta, tempoMs: Math.min(Date.now() - inicio.current, 3_600_000), contexto });
      setRevelado(true);
      registrarResultado(q.id, r.correcao.correta);
      setHist(h => [{ resposta, correta: r.correcao.correta ? 1 : 0, pontos: r.correcao.pontos, tempo_ms: Date.now() - inicio.current, contexto, criado_em: new Date().toISOString() }, ...h]);
      if (contexto === 'revisao' || !r.correcao.correta) recarregarProgresso();
    } catch (e: any) { toast(e.message, 'erro'); }
    finally { setEnviando(false); }
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select') || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowRight' && prox) nav(`${base}${prox}`);
      if (e.key === 'ArrowLeft' && ant) nav(`${base}${ant}`);
      if (e.key === 'Enter' && !revelado && resposta != null) { e.preventDefault(); responder(); }
      if (e.key.toLowerCase() === 'f' && q) alternarFavorito(q.id);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  if (!q) return <Vazio icone={<Link2 />} titulo="Questão não encontrada" acao={<Link to="/questoes" className="btn btn-sec">Voltar ao banco</Link>} />;
  const fav = progresso.favoritos.includes(q.id);
  const simul = isSimulavel(q);

  return (
    <>
      <AcaoFixaClasse ativa={movel && simul} />
      {pos >= 0 && seq.length > 1 && <div className="progresso-fino" aria-hidden><span style={{ width: `${((pos + 1) / seq.length) * 100}%` }} /></div>}
      <div className="linha entre" style={{ margin: '14px 0', flexWrap: 'nowrap' }}>
        <button className="btn btn-fantasma btn-p" onClick={() => nav(-1)}><ChevronLeft size={16} />Voltar</button>
        <div className="linha" style={{ flexWrap: 'nowrap' }}>
          {pos >= 0 && <span className="mini suave numero" style={{ fontSize: 14 }}>{pos + 1} <span className="suave">de</span> {seq.length}</span>}
          <button className="btn btn-sec btn-icone so-desktop" disabled={!ant} onClick={() => ant && nav(`${base}${ant}`)} aria-label="Questão anterior" title="Anterior (←)"><ArrowLeft size={17} /></button>
          <button className="btn btn-sec btn-icone so-desktop" disabled={!prox} onClick={() => prox && nav(`${base}${prox}`)} aria-label="Próxima questão" title="Próxima (→)"><ArrowRight size={17} /></button>
          <button className={`btn btn-sec btn-icone ${fav ? 'ativo' : ''}`} onClick={() => alternarFavorito(q.id)} aria-pressed={fav} aria-label={fav ? 'Remover dos favoritos' : 'Favoritar'} title="Favoritar (F)"><Star size={17} fill={fav ? 'currentColor' : 'none'} /></button>
        </div>
      </div>
      <div className="resolver">
        <div>
          <QuestaoView q={q} textos={textos} modo="livre" resposta={resposta} onResposta={revelado ? undefined : setResposta} revelado={revelado || !simul} teclado={!revelado} />
          {simul && movel && (
            <div className="acao-fixa">
              <button className="btn btn-sec btn-icone" disabled={!ant} onClick={() => ant && nav(`${base}${ant}`)} aria-label="Questão anterior"><ArrowLeft size={18} /></button>
              {!revelado ? (
                <button className="btn btn-primario crescer" disabled={resposta == null || enviando || (Array.isArray(resposta) && !resposta.some(Boolean))} onClick={responder}><Send size={17} />{enviando ? 'Enviando…' : 'Responder'}</button>
              ) : (
                <>
                  <button className="btn btn-sec crescer" onClick={() => { setResposta(null); setRevelado(false); inicio.current = Date.now(); }}><RotateCcw size={16} />De novo</button>
                  {prox && <button className="btn btn-primario crescer" onClick={() => nav(`${base}${prox}`)}>Próxima<ArrowRight size={16} /></button>}
                </>
              )}
              {(!revelado || !prox) && <button className="btn btn-sec btn-icone" disabled={!prox} onClick={() => prox && nav(`${base}${prox}`)} aria-label="Próxima questão"><ArrowRight size={18} /></button>}
            </div>
          )}
          {simul && !movel && (
            <div className="linha" style={{ marginTop: 14 }}>
              {!revelado ? (
                <button className="btn btn-primario btn-g" disabled={resposta == null || enviando || (Array.isArray(resposta) && !resposta.some(Boolean))} onClick={responder}><Send size={17} />{enviando ? 'Enviando…' : 'Responder'}</button>
              ) : (
                <>
                  <button className="btn btn-sec" onClick={() => { setResposta(null); setRevelado(false); inicio.current = Date.now(); }}><RotateCcw size={16} />Tentar de novo</button>
                  {prox && <button className="btn btn-primario" onClick={() => nav(`${base}${prox}`)}>Próxima questão<ArrowRight size={16} /></button>}
                </>
              )}
              <span className="mini suave">{!revelado ? 'Dica: use 1–5 ou A–E para escolher e Enter para responder.' : ''}</span>
            </div>
          )}
        </div>
        <aside className="coluna" style={{ gap: 14 }}>
          <section className="cartao pad">
            <h3 className="linha" style={{ marginBottom: 10 }}><NotebookPen size={17} />Anotações</h3>
            <textarea className="entrada" rows={4} maxLength={4000} value={nota} onChange={e => setNota(e.target.value)} placeholder="Escreva uma dica para você mesmo…" aria-label="Anotação pessoal" />
            <button className="btn btn-sec btn-p" style={{ marginTop: 8 }} disabled={nota === (progresso.anotacoes[q.id] ?? '')}
              onClick={() => salvarAnotacao(q.id, nota).then(() => toast('Anotação salva')).catch(e => toast(e.message, 'erro'))}>Salvar anotação</button>
          </section>
          <section className="cartao pad">
            <h3 className="linha" style={{ marginBottom: 10 }}><History size={17} />Suas tentativas</h3>
            {hist.length === 0 ? <p className="suave pequeno" style={{ margin: 0 }}>Você ainda não respondeu esta questão.</p> : (
              <div className="coluna" style={{ gap: 6 }}>
                {hist.slice(0, 8).map((h, i) => (
                  <div key={i} className="linha entre pequeno">
                    <span className="linha" style={{ gap: 6 }}><span className={`estado-ponto ${h.correta ? 'ok' : 'nok'}`} />{dataHora(h.criado_em)}</span>
                    <span className="suave">{h.contexto === 'simulado' ? 'simulado' : h.contexto === 'revisao' ? 'revisão' : 'prática'}{h.tempo_ms ? ` · ${duracao(h.tempo_ms)}` : ''}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
          {relacionadas.length > 0 && (
            <section className="cartao pad">
              <h3 style={{ marginBottom: 10 }}>Questões relacionadas</h3>
              <div className="coluna" style={{ gap: 8 }}>
                {relacionadas.map(r => (
                  <Link key={r.id} to={`/questoes/${r.id}`} className="linha pequeno" style={{ gap: 8 }}>
                    <SeloOrigem q={r} curto /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{semMarcas(r.enunciado).slice(0, 70) || r.id}</span>
                  </Link>
                ))}
              </div>
              <p className="mini suave" style={{ marginBottom: 0 }}>Cada questão real tem duas inéditas que trabalham o mesmo conteúdo.</p>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}

function AcaoFixaClasse({ ativa }: { ativa: boolean }) { useClasseCorpo('com-acao-fixa', ativa); return null; }
