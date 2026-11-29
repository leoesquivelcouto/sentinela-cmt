import { useEffect, useRef, type ReactNode } from 'react';
import { BadgeCheck, Sparkles, X } from 'lucide-react';
import type { Questao } from '../../../shared/types.ts';

export function Modal({ titulo, aberto, onFechar, children, rodape, largo }: { titulo: ReactNode; aberto: boolean; onFechar: () => void; children: ReactNode; rodape?: ReactNode; largo?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const anterior = document.activeElement as HTMLElement | null;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar(); };
    document.addEventListener('keydown', esc);
    setTimeout(() => ref.current?.querySelector<HTMLElement>('input, select, textarea, button:not([data-fechar])')?.focus(), 30);
    return () => { document.removeEventListener('keydown', esc); anterior?.focus?.(); };
  }, [aberto, onFechar]);
  if (!aberto) return null;
  return (
    <div className="modal-fundo" onMouseDown={e => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className={`modal ${largo ? 'largo' : ''}`} role="dialog" aria-modal="true" aria-label={typeof titulo === 'string' ? titulo : undefined} ref={ref}>
        <div className="modal-cab"><h3>{titulo}</h3><button className="btn btn-fantasma btn-icone" data-fechar onClick={onFechar} aria-label="Fechar"><X size={18} /></button></div>
        <div className="modal-corpo">{children}</div>
        {rodape && <div className="modal-rodape">{rodape}</div>}
      </div>
    </div>
  );
}

export function SeloOrigem({ q, curto }: { q: Pick<Questao, 'origem' | 'prova' | 'numero'>; curto?: boolean }) {
  return q.origem === 'real'
    ? <span className="selo selo-real" title="Questão oficial de prova anterior"><BadgeCheck size={13} />{curto ? 'Real' : `Real · ${q.prova.slice(2)}`}</span>
    : <span className="selo selo-inedita" title="Questão inédita elaborada para treino (não é oficial)"><Sparkles size={13} />Inédita</span>;
}

export function Vazio({ icone, titulo, children, acao }: { icone: ReactNode; titulo: string; children?: ReactNode; acao?: ReactNode }) {
  return <div className="vazio"><div className="icone-vazio">{icone}</div><h3>{titulo}</h3>{children && <div style={{ maxWidth: 420 }}>{children}</div>}{acao}</div>;
}

export function Esqueleto({ h = 18, w = '100%', r }: { h?: number; w?: number | string; r?: number }) {
  return <div className="esqueleto" style={{ height: h, width: w, borderRadius: r }} aria-hidden />;
}

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return <div className="coluna" style={{ padding: '24px 0' }} aria-busy="true" aria-live="polite"><span className="visualmente-oculto">{texto}</span><Esqueleto h={30} w="40%" /><Esqueleto h={110} /><Esqueleto h={110} /></div>;
}

export function Barra({ pct, tipo }: { pct: number; tipo?: 'latao' | 'ok' }) {
  return <div className={`barra ${tipo ?? ''}`} role="progressbar" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${Math.max(0, Math.min(1, pct)) * 100}%` }} /></div>;
}

export function Metrica({ rotulo, valor, detalhe, icone, children }: { rotulo: string; valor: ReactNode; detalhe?: ReactNode; icone?: ReactNode; children?: ReactNode }) {
  return <div className="cartao metrica"><div className="rotulo-m">{icone}{rotulo}</div><div className="valor">{valor}</div>{detalhe && <div className="detalhe">{detalhe}</div>}{children}</div>;
}

export function Toasts({ itens }: { itens: { id: number; msg: string; tipo: string }[] }) {
  return <div className="toasts" role="status" aria-live="polite">{itens.map(t => <div key={t.id} className={`toast ${t.tipo === 'erro' ? 'erro' : ''}`}>{t.msg}</div>)}</div>;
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
