import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, BadgeCheck, CheckCircle2, Sparkles, X } from 'lucide-react';
import type { Questao } from '../../../shared/types.ts';

/** true quando a tela é de celular (mesmo ponto de quebra da barra de abas). */
export function useMovel(largura = 960) {
  const consulta = `(max-width: ${largura}px)`;
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(consulta).matches);
  useEffect(() => {
    const mq = window.matchMedia(consulta);
    const f = () => setM(mq.matches);
    f(); mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, [consulta]);
  return m;
}

/** Marca uma classe no <body> enquanto o componente estiver montado (ex.: barra de ação fixa no celular). */
export function useClasseCorpo(classe: string, ativa = true) {
  useEffect(() => {
    if (!ativa) return;
    document.body.classList.add(classe);
    return () => document.body.classList.remove(classe);
  }, [classe, ativa]);
}

/** Emblema da Sentinela: escudo de latão com o visto. */
export function Emblema({ tamanho = 22, animado }: { tamanho?: number; animado?: boolean }) {
  const id = useRef('g' + Math.random().toString(36).slice(2, 8)).current;
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f0d48f" /><stop offset=".5" stopColor="#cf9f43" /><stop offset="1" stopColor="#9c6f1b" /></linearGradient></defs>
      <path className={animado ? 'tracado' : undefined} d="M12 2.6 19.2 5.6v5.6c0 4.7-3.1 8.2-7.2 10.2-4.1-2-7.2-5.5-7.2-10.2V5.6z" fill="none" stroke={`url(#${id})`} strokeWidth="1.9" strokeLinejoin="round" />
      <path className={animado ? 'check' : undefined} d="m8.6 12.1 2.4 2.4 4.6-5" fill="none" stroke="#f6f1e4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Modal({ titulo, aberto, onFechar, children, rodape, largo, classe }: { titulo: ReactNode; aberto: boolean; onFechar: () => void; children: ReactNode; rodape?: ReactNode; largo?: boolean; classe?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const arrasto = useRef<{ y0: number; dy: number } | null>(null);
  useEffect(() => {
    if (!aberto) return;
    const anterior = document.activeElement as HTMLElement | null;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar(); };
    document.addEventListener('keydown', esc);
    const rolagem = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const movel = window.matchMedia('(max-width: 680px)').matches;
    // no celular não abrimos o teclado automaticamente: o foco vai para a própria janela
    setTimeout(() => (movel ? ref.current : ref.current?.querySelector<HTMLElement>('input, select, textarea, button:not([data-fechar])') ?? ref.current)?.focus({ preventScroll: true }), 30);
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = rolagem; anterior?.focus?.({ preventScroll: true }); };
  }, [aberto, onFechar]);

  // arrastar a folha para baixo fecha a janela (celular)
  const inicio = (e: React.PointerEvent) => {
    if (!window.matchMedia('(max-width: 680px)').matches || (e.target as HTMLElement).closest('button, a, input')) return;
    arrasto.current = { y0: e.clientY, dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    ref.current?.classList.remove('soltando');
  };
  const mover = (e: React.PointerEvent) => {
    if (!arrasto.current || !ref.current) return;
    arrasto.current.dy = Math.max(0, e.clientY - arrasto.current.y0);
    ref.current.style.transform = `translateY(${arrasto.current.dy}px)`;
  };
  const soltar = () => {
    if (!arrasto.current || !ref.current) return;
    const { dy } = arrasto.current; arrasto.current = null;
    ref.current.classList.add('soltando');
    if (dy > 110) { ref.current.style.transform = 'translateY(100%)'; setTimeout(onFechar, 180); }
    else ref.current.style.transform = '';
  };

  if (!aberto) return null;
  return (
    <div className="modal-fundo" onMouseDown={e => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className={`modal ${largo ? 'largo' : ''} ${classe ?? ''}`} role="dialog" aria-modal="true" aria-label={typeof titulo === 'string' ? titulo : undefined} ref={ref} tabIndex={-1}>
        <div className="puxador" aria-hidden onPointerDown={inicio} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar} />
        <div className="modal-cab" onPointerDown={inicio} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}>
          <h3>{titulo}</h3><button className="btn btn-fantasma btn-icone" data-fechar onClick={onFechar} aria-label="Fechar"><X size={18} /></button>
        </div>
        <div className="modal-corpo">{children}</div>
        {rodape && <div className="modal-rodape">{rodape}</div>}
      </div>
    </div>
  );
}

export function SeloOrigem({ q, curto }: { q: Pick<Questao, 'origem' | 'prova' | 'numero'>; curto?: boolean }) {
  return q.origem === 'real'
    ? <span className="selo selo-real" title="Questão oficial de prova anterior"><BadgeCheck size={12} />{curto ? 'Real' : `Real · ${q.prova.slice(2)}`}</span>
    : <span className="selo selo-inedita" title="Questão inédita elaborada para treino (não é oficial)"><Sparkles size={12} />Inédita</span>;
}

export function Vazio({ icone, titulo, children, acao }: { icone: ReactNode; titulo: string; children?: ReactNode; acao?: ReactNode }) {
  return <div className="vazio"><div className="icone-vazio">{icone}</div><h3>{titulo}</h3>{children && <div style={{ maxWidth: 420 }}>{children}</div>}{acao && <div style={{ marginTop: 8 }}>{acao}</div>}</div>;
}

export function Esqueleto({ h = 18, w = '100%', r }: { h?: number; w?: number | string; r?: number }) {
  return <div className="esqueleto" style={{ height: h, width: w, borderRadius: r }} aria-hidden />;
}

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <div className="coluna" style={{ padding: '24px 0', gap: 14 }} aria-busy="true" aria-live="polite">
      <span className="visualmente-oculto">{texto}</span>
      <Esqueleto h={14} w={120} /><Esqueleto h={36} w="46%" />
      <div className="metricas" style={{ marginTop: 8 }}>{[0, 1, 2, 3].map(i => <Esqueleto key={i} h={118} r={18} />)}</div>
      <Esqueleto h={220} r={18} />
    </div>
  );
}

/** Tela de abertura: o emblema é desenhado enquanto a sessão e o banco carregam. */
export function Abertura({ texto = 'Preparando seus estudos' }: { texto?: string }) {
  return <div className="abertura" aria-busy="true" aria-live="polite"><div><Emblema tamanho={64} animado /><p>{texto}</p></div></div>;
}

/** Valor que parte do zero na primeira exibição, para barras e anéis animarem ao aparecer. */
export function useValorAnimado(valor: number) {
  const [v, setV] = useState(0);
  useEffect(() => { const r = requestAnimationFrame(() => setV(valor)); return () => cancelAnimationFrame(r); }, [valor]);
  return v;
}

/** Número que conta até o valor final (respeita prefers-reduced-motion). */
export function Contador({ valor, formato = (n: number) => Math.round(n).toLocaleString('pt-BR') }: { valor: number; formato?: (n: number) => string }) {
  const [v, setV] = useState(valor);
  const anterior = useRef(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !isFinite(valor)) { setV(valor); return; }
    const de = anterior.current, t0 = performance.now(), dur = 900;
    let r = 0;
    const passo = (t: number) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      setV(de + (valor - de) * e);
      if (k < 1) r = requestAnimationFrame(passo); else anterior.current = valor;
    };
    r = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(r);
  }, [valor]);
  return <>{formato(v)}</>;
}

export function Barra({ pct, tipo }: { pct: number; tipo?: 'latao' | 'ok' }) {
  const alvo = Math.max(0, Math.min(1, pct || 0));
  const v = useValorAnimado(alvo);
  return <div className={`barra ${tipo ?? ''}`} role="progressbar" aria-valuenow={Math.round(alvo * 100)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${v * 100}%` }} /></div>;
}

export function Metrica({ rotulo, valor, detalhe, icone, children }: { rotulo: string; valor: ReactNode; detalhe?: ReactNode; icone?: ReactNode; children?: ReactNode }) {
  return <div className="cartao metrica"><div className="rotulo-m">{icone}{rotulo}</div><div className="valor">{typeof valor === 'number' ? <Contador valor={valor} /> : valor}</div>{detalhe && <div className="detalhe">{detalhe}</div>}{children}</div>;
}

export function Toasts({ itens }: { itens: { id: number; msg: string; tipo: string }[] }) {
  return (
    <div className="toasts" role="status" aria-live="polite">
      {itens.map(t => <div key={t.id} className={`toast ${t.tipo === 'erro' ? 'erro' : ''}`}>{t.tipo === 'erro' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}{t.msg}</div>)}
    </div>
  );
}

export const pct = (x: number) => `${Math.round(x * 100)}%`;
export function duracao(ms: number | null | undefined) {
  if (ms == null || !isFinite(ms)) return '—';
  const s = Math.round(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  return h ? `${h}h${String(m).padStart(2, '0')}` : m ? `${m}min${ss ? ` ${String(ss).padStart(2, '0')}s` : ''}` : `${ss}s`;
}
export function relogio(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  return `${h ? h + ':' : ''}${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
export function dataCurta(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
}
export function dataHora(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace('.', '');
}
export function plural(n: number, s: string, p?: string) { return `${n.toLocaleString('pt-BR')} ${n === 1 ? s : (p ?? s + 's')}`; }
