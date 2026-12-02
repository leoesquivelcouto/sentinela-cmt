import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BookOpenText, Check, ChevronDown, ChevronUp, FileText, Info, Strikethrough, X } from 'lucide-react';
import type { Questao, Resposta, Texto } from '../../../shared/types.ts';
import { DISCIPLINAS, isSimulavel } from '../../../shared/types.ts';
import { corrigir } from '../../../shared/grading.ts';
import { Modal, SeloOrigem } from './ui.tsx';
import { url, urlProvaCurso } from '../backend.ts';
import { segmentosMarcados } from '../../../shared/marcas.ts';

export function urlProva(arquivo: string) {
  return urlProvaCurso(arquivo);
}

/** Uma linha de texto com os destaques da prova (negrito, itálico e sublinhado). */
export function Marcado({ texto }: { texto: string }) {
  const segs = segmentosMarcados(texto);
  if (segs.length === 1 && !segs[0].b && !segs[0].i && !segs[0].u) return <>{texto}</>;
  return <>{segs.map((g, i) => {
    let el: ReactNode = g.t;
    if (g.u) el = <u>{el}</u>;
    if (g.i) el = <em>{el}</em>;
    if (g.b) el = <strong>{el}</strong>;
    return <span key={i}>{el}</span>;
  })}</>;
}

function Paragrafos({ texto }: { texto: string }) {
  return <>{texto.split('\n').filter(l => l.trim()).map((l, i) => <p key={i}><Marcado texto={l} /></p>)}</>;
}

/** Texto como na prova, linha a linha e numerado, porque os itens citam "linha N". */
function LinhasNumeradas({ texto }: { texto: string }) {
  return (
    <ol className="linhas-numeradas">
      {texto.split('\n').map((l, i) => <li key={i}><span className="n" aria-hidden>{i + 1}</span><span><Marcado texto={l} /></span></li>)}
    </ol>
  );
}

export function VisualizadorPdf({ url, pagina, titulo, onFechar }: { url: string; pagina?: number | null; titulo: string; onFechar: () => void }) {
  return (
    <Modal titulo={titulo} aberto onFechar={onFechar} largo rodape={<><a className="btn btn-sec" href={url} target="_blank" rel="noopener">Abrir em nova aba</a><a className="btn btn-primario" href={url} download>Baixar</a></>}>
      <iframe title={titulo} src={`${url}#page=${pagina ?? 1}&view=FitH`} style={{ width: '100%', height: '70vh', border: '1px solid var(--linha)', borderRadius: 10, background: '#fff' }} />
    </Modal>
  );
}

export function TextoApoio({ t, inicialRecolhido }: { t: Texto; inicialRecolhido?: boolean }) {
  const [recolhido, setRecolhido] = useState(!!inicialRecolhido && t.conteudo.length > 600);
  const [pdf, setPdf] = useState(false);
  return (
    <div className={`texto-apoio ${recolhido ? 'recolhido' : ''}`}>
      <h4><BookOpenText size={15} />{t.titulo ?? (t.tipo === 'novo' ? 'Texto de apoio' : `Texto de apoio · ${t.id}`)}
        {t.tipo === 'novo' && <span className="selo selo-inedita" style={{ marginLeft: 'auto' }}>Texto inédito</span>}
      </h4>
      <div className="corpo-texto">
        {t.tipo === 'resumo' && <p className="mini suave" style={{ fontStyle: 'italic' }}>Resumo — o texto original é de terceiros e não é reproduzido aqui.</p>}
        {t.linhasNumeradas ? <LinhasNumeradas texto={t.conteudo} /> : <Paragrafos texto={t.conteudo} />}
        {t.figuras.map(f => <div className="figura" key={f.src}><img src={url(f.src)} alt="Figura do texto de apoio" loading="lazy" width={f.w} height={f.h} /></div>)}
      </div>
      <div className="linha mini suave" style={{ marginTop: 6 }}>
        {t.credito && <span><Marcado texto={t.credito} /></span>}
        {t.arquivo && <button className="btn btn-fantasma btn-p" onClick={() => setPdf(true)}><FileText size={14} />Ver na prova original{t.pagina ? ` (p. ${t.pagina})` : ''}</button>}
        {t.conteudo.length > 600 && <button className="btn btn-fantasma btn-p" onClick={() => setRecolhido(r => !r)}>{recolhido ? <><ChevronDown size={14} />Mostrar tudo</> : <><ChevronUp size={14} />Recolher</>}</button>}
      </div>
      {pdf && t.arquivo && <VisualizadorPdf url={urlProva(t.arquivo)} pagina={t.pagina} titulo={`Prova original – ${t.prova}`} onFechar={() => setPdf(false)} />}
    </div>
  );
}

export type ModoExibicao = 'livre' | 'estudo_junto' | 'estudo_selecao' | 'estudo_imediato' | 'prova' | 'revisao';

interface Props {
  q: Questao;
  textos: Record<string, Texto>;
  modo: ModoExibicao;
  resposta: Resposta;
  onResposta?: (r: Resposta) => void;
  revelado: boolean;
  onRevelar?: () => void;
  numero?: string;
  teclado?: boolean;
  ocultarTextos?: string[];
}

export function QuestaoView({ q, textos, modo, resposta, onResposta, revelado, onRevelar, numero, teclado, ocultarTextos }: Props) {
  const [riscadas, setRiscadas] = useState<string[]>([]);
  const [pdf, setPdf] = useState(false);
  useEffect(() => setRiscadas([]), [q.id]);
  const travado = revelado || modo === 'revisao' || !onResposta;
  const mostrarGabarito = revelado || modo === 'estudo_junto' || modo === 'revisao';
  const c = useMemo(() => (mostrarGabarito ? corrigir(q, resposta) : null), [mostrarGabarito, q, resposta]);
  const simulavel = isSimulavel(q);

  const escolher = (letra: string) => {
    if (travado || !onResposta) return;
    onResposta(resposta === letra ? null : letra);
    if (modo === 'estudo_imediato') onRevelar?.();
  };
  const escolherItem = (i: number, v: 'C' | 'E') => {
    if (travado || !onResposta) return;
    const atual = Array.isArray(resposta) ? [...resposta] : q.itens.map(() => null);
    atual[i] = atual[i] === v ? null : v;
    onResposta(atual);
    if (modo === 'estudo_imediato' && atual.every(x => x)) onRevelar?.();
  };

  useEffect(() => {
    if (!teclado || q.tipo !== 'me') return;
    const h = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (alvo.closest('input, textarea, select, [contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toUpperCase();
      const idx = ['1', '2', '3', '4', '5'].indexOf(k);
      const letra = idx >= 0 ? 'ABCDE'[idx] : 'ABCDE'.includes(k) && k.length === 1 ? k : null;
      if (letra && q.alternativas.some(a => a.letra === letra)) { e.preventDefault(); escolher(letra); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const classeAlt = (letra: string) => {
    const sel = resposta === letra;
    if (mostrarGabarito && simulavel) {
      if (letra === q.gabarito) return 'certa';
      if (sel) return 'errada';
    }
    return sel ? 'sel' : '';
  };

  return (
    <article className="cartao questao" aria-labelledby={`q-${q.id}`}>
      <div className="questao-meta">
        {numero && <span id={`q-${q.id}`} className="numero" style={{ fontSize: 20, marginRight: 4 }}>{numero}</span>}
        <SeloOrigem q={q} />
        <span className="etiqueta">{DISCIPLINAS[q.disciplina]}</span>
        <span className="etiqueta">{q.assunto}</span>
        <span className="etiqueta">{q.dificuldade}</span>
        <span className="mini suave" style={{ marginLeft: 'auto' }}>{q.origem === 'real' ? `${q.prova} · questão ${String(q.numero ?? '').padStart(2, '0')}` : `inédita · base ${q.baseId}`}</span>
      </div>
      {q.status === 'anulada' && <div className="aviso-original" style={{ background: 'var(--erro-claro)' }}><Info size={16} /><span>Questão <strong>anulada</strong> pela banca no gabarito definitivo. Fica disponível para consulta, mas não conta nas estatísticas.</span></div>}
      {q.status === 'defeituosa' && <div className="aviso-original" style={{ background: 'var(--erro-claro)' }}><Info size={16} /><span>{q.nota}</span></div>}
      {q.status === 'indeterminada' && <div className="aviso-original"><Info size={16} /><span>{q.nota ?? 'Resposta não determinável com segurança.'}</span></div>}
      {q.textos.filter(t => !ocultarTextos?.includes(t)).map(t => textos[t] && <TextoApoio key={t} t={textos[t]} inicialRecolhido={modo === 'revisao'} />)}
      {q.dependeOriginal && q.fonte && (
        <div className="aviso-original"><FileText size={16} style={{ flex: 'none', marginTop: 2 }} />
          <span>Esta questão usa um texto ou imagem de terceiros que só está na prova original.{' '}
            <button className="btn btn-sec btn-p" onClick={() => setPdf(true)}>Abrir prova{q.fonte.pagina ? ` na p. ${q.fonte.pagina}` : ''}</button></span>
        </div>
      )}
      <div className="enunciado"><Paragrafos texto={q.enunciado} /></div>
      {q.figuras.map(f => <div className="figura" key={f.src}><img src={url(f.src)} alt={`Figura da questão ${q.id}`} loading="lazy" width={f.w} height={f.h} /></div>)}

      {q.tipo === 'me' && (
        <ul className="alternativas" role="radiogroup" aria-label="Alternativas">
          {q.alternativas.map(a => {
            const cls = classeAlt(a.letra);
            const risc = riscadas.includes(a.letra);
            return (
              <li key={a.letra} className="alt-linha">
                <button type="button" role="radio" aria-checked={resposta === a.letra} disabled={travado}
                  className={`alt ${cls} ${risc ? 'riscada' : ''}`} onClick={() => escolher(a.letra)}>
                  <span className="letra">{cls === 'certa' ? <Check size={16} /> : cls === 'errada' ? <X size={16} /> : a.letra}</span>
                  <span className="texto-alt"><Marcado texto={a.texto} /></span>
                </button>
                {!travado && <button type="button" className="btn btn-fantasma btn-icone riscar" title="Riscar alternativa" aria-label={`Riscar alternativa ${a.letra}`}
                  onClick={() => setRiscadas(r => (r.includes(a.letra) ? r.filter(x => x !== a.letra) : [...r, a.letra]))}><Strikethrough size={15} /></button>}
              </li>
            );
          })}
        </ul>
      )}
      {q.tipo === 'ce' && (
        <div className="itens-ce">
          {q.itens.map((it, i) => {
            const r = Array.isArray(resposta) ? resposta[i] : null;
            const g = Array.isArray(q.gabarito) ? q.gabarito[i] : null;
            const est = mostrarGabarito && simulavel && r ? (r === g ? 'certa' : 'errada') : '';
            return (
              <div className={`item-ce ${est}`} key={i}>
                <span className="rot">{it.rotulo}</span>
                <span><Marcado texto={it.texto} /></span>
                <div className="ce-botoes" role="group" aria-label={`Item ${it.rotulo}`}>
                  {(['C', 'E'] as const).map(v => (
                    <button key={v} type="button" className={`ce-btn ${r === v ? 'on' : ''} ${mostrarGabarito && g === v ? 'gab' : ''}`} aria-pressed={r === v}
                      disabled={travado} onClick={() => escolherItem(i, v)} title={v === 'C' ? 'Certo' : 'Errado'}>{v}</button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {q.tipo === 'red' && <div className="feedback neutro"><Info size={18} /><div className="corpo">Proposta de produção textual. Escreva seu texto em papel, respeitando o número de linhas pedido, e peça a um professor que o avalie.</div></div>}
      {q.rodape && <div className="enunciado mini suave" style={{ marginTop: 12 }}><Paragrafos texto={q.rodape} /></div>}

      {modo === 'estudo_selecao' && !revelado && onRevelar && simulavel && (
        <div className="linha" style={{ marginTop: 16 }}>
          <button className="btn btn-sec" disabled={resposta == null || (Array.isArray(resposta) && !resposta.some(Boolean))} onClick={onRevelar}>Ver resposta</button>
        </div>
      )}

      {mostrarGabarito && simulavel && (
        <div className={`feedback ${c?.respondida ? (c.correta ? 'ok' : 'nok') : 'neutro'}`} role="status">
          {c?.respondida ? (c.correta ? <Check size={20} /> : <X size={20} />) : <Info size={20} />}
          <div className="corpo">
            <strong>{c?.respondida ? (c.correta ? 'Resposta correta!' : q.tipo === 'ce' && c.pontos > 0 ? `Você acertou ${Math.round(c.pontos * q.itens.length)} de ${q.itens.length} itens.` : 'Resposta incorreta.') : 'Gabarito'}</strong>
            <div className="pequeno">Gabarito: <strong>{Array.isArray(q.gabarito) ? q.gabarito.map((g, i) => `${q.itens[i]?.rotulo}-${g}`).join('  ') : q.gabarito}</strong>
              {' · '}{q.gabaritoFonte === 'oficial' ? 'gabarito oficial definitivo' : q.gabaritoFonte === 'proposto' ? 'gabarito proposto (a banca não publicou gabarito desta prova)' : 'questão inédita do banco'}</div>
          </div>
        </div>
      )}
      {mostrarGabarito && (q.resolucao || q.nota) && (
        <div className="resolucao">
          {q.resolucao && <><strong>Resolução comentada.</strong> <Marcado texto={q.resolucao} /></>}
          {q.nota && q.status === 'ok' && <div className="mini suave" style={{ marginTop: 6 }}>Nota: {q.nota}</div>}
        </div>
      )}
      {pdf && q.fonte && <VisualizadorPdf url={urlProva(q.fonte.arquivo)} pagina={q.fonte.pagina} titulo={`Prova original – ${q.prova}`} onFechar={() => setPdf(false)} />}
    </article>
  );
}
