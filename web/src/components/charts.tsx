import { useId, useState } from 'react';
import { pct } from './ui.tsx';

/** Anel de progresso (0..1). */
export function Anel({ valor, tamanho = 120, espessura = 11, rotulo, cor = 'var(--naval-2)' }: { valor: number; tamanho?: number; espessura?: number; rotulo?: string; cor?: string }) {
  const r = (tamanho - espessura) / 2, c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, valor || 0));
  return (
    <div className="anel" style={{ width: tamanho, height: tamanho }}>
      <svg width={tamanho} height={tamanho} role="img" aria-label={`${rotulo ?? ''} ${pct(v)}`}>
        <circle cx={tamanho / 2} cy={tamanho / 2} r={r} fill="none" stroke="var(--papel-2)" strokeWidth={espessura} />
        <circle cx={tamanho / 2} cy={tamanho / 2} r={r} fill="none" stroke={cor} strokeWidth={espessura} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} transform={`rotate(-90 ${tamanho / 2} ${tamanho / 2})`} style={{ transition: 'stroke-dashoffset .9s cubic-bezier(.2,.7,.2,1)' }} />
      </svg>
      <div className="centro"><div className="numero" style={{ fontSize: tamanho * 0.24 }}>{pct(v)}</div>{rotulo && <div className="mini suave">{rotulo}</div>}</div>
    </div>
  );
}

/** Barras horizontais com aproveitamento. */
export function BarrasH({ dados, vazio = 'Sem dados ainda.' }: { dados: { rotulo: string; pct: number; n: number; extra?: string }[]; vazio?: string }) {
  if (!dados.length) return <p className="suave pequeno">{vazio}</p>;
  return (
    <div className="barras-h">
      {dados.map(d => (
        <div className="barra-h" key={d.rotulo} title={`${d.rotulo}: ${pct(d.pct)} em ${d.n} tentativas`}>
          <span className="nome">{d.rotulo}</span>
          <div className={`barra ${d.pct >= 0.7 ? 'ok' : d.pct < 0.5 ? '' : 'latao'}`}><span style={{ width: `${d.pct * 100}%`, background: d.pct < 0.5 ? 'var(--erro)' : undefined }} /></div>
          <span className="numero" style={{ minWidth: 70, textAlign: 'right' }}>{pct(d.pct)} <span className="mini suave">({d.n})</span></span>
        </div>
      ))}
    </div>
  );
}

/** Linha da evolução do aproveitamento com volume em barras. */
export function Evolucao({ pontos, altura = 200 }: { pontos: { rotulo: string; pct: number; n: number }[]; altura?: number }) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  if (pontos.length < 2) return <p className="suave pequeno">Responda questões em pelo menos dois dias diferentes para ver sua evolução.</p>;
  const L = 640, H = altura, m = { e: 36, d: 12, t: 12, b: 28 };
  const w = L - m.e - m.d, h = H - m.t - m.b;
  const maxN = Math.max(...pontos.map(p => p.n));
  const x = (i: number) => m.e + (pontos.length === 1 ? w / 2 : (i / (pontos.length - 1)) * w);
  const y = (v: number) => m.t + h - v * h;
  const caminho = pontos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.pct).toFixed(1)}`).join(' ');
  const area = `${caminho} L${x(pontos.length - 1)},${m.t + h} L${x(0)},${m.t + h} Z`;
  const passo = Math.ceil(pontos.length / 8);
  return (
    <svg className="grafico" viewBox={`0 0 ${L} ${H}`} width="100%" role="img" aria-label="Evolução do aproveitamento" onMouseLeave={() => setHover(null)}>
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--naval-2)" stopOpacity=".22" /><stop offset="1" stopColor="var(--naval-2)" stopOpacity="0" /></linearGradient></defs>
      {[0, .25, .5, .75, 1].map(v => <g key={v}><line className="grade-y" x1={m.e} x2={L - m.d} y1={y(v)} y2={y(v)} strokeDasharray={v ? '3 4' : undefined} /><text x={m.e - 6} y={y(v) + 4} textAnchor="end">{v * 100}%</text></g>)}
      {pontos.map((p, i) => <rect key={i} x={x(i) - 4} y={m.t + h - (p.n / maxN) * h * 0.35} width={8} height={(p.n / maxN) * h * 0.35} rx={2} fill="var(--latao-2)" opacity={.35} />)}
      <path d={area} fill={`url(#${id})`} />
      <path d={caminho} fill="none" stroke="var(--naval-2)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {pontos.map((p, i) => (
        <g key={i} onMouseEnter={() => setHover(i)}>
          <rect x={x(i) - w / pontos.length / 2} y={m.t} width={w / pontos.length} height={h} fill="transparent" />
          <circle cx={x(i)} cy={y(p.pct)} r={hover === i ? 5.5 : 3.5} fill="var(--superficie)" stroke="var(--naval-2)" strokeWidth={2} />
          {i % passo === 0 && <text x={x(i)} y={H - 8} textAnchor="middle">{p.rotulo}</text>}
        </g>
      ))}
      {hover != null && (() => {
        const p = pontos[hover]; const tx = Math.min(Math.max(x(hover), m.e + 60), L - 70);
        return <g><rect x={tx - 62} y={4} width={124} height={34} rx={7} fill="var(--tinta)" /><text x={tx} y={18} textAnchor="middle" style={{ fill: 'var(--papel)', fontWeight: 700 }}>{p.rotulo} · {pct(p.pct)}</text><text x={tx} y={31} textAnchor="middle" style={{ fill: 'var(--papel)' }}>{p.n} respostas</text></g>;
      })()}
    </svg>
  );
}

/** Mapa de calor da atividade (últimas semanas). */
export function Calendario({ dias, semanas = 18 }: { dias: Record<string, number>; semanas?: number }) {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const inicio = new Date(hoje); inicio.setDate(inicio.getDate() - (semanas * 7 - 1) - inicio.getDay() + 0);
  const cel: { d: Date; n: number }[] = [];
  for (let d = new Date(inicio); d <= hoje; d.setDate(d.getDate() + 1)) {
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    cel.push({ d: new Date(d), n: dias[k] ?? 0 });
  }
  const max = Math.max(1, ...cel.map(c => c.n));
  const s = 13, g = 3;
  const cols = Math.ceil(cel.length / 7);
  return (
    <svg viewBox={`0 0 ${cols * (s + g)} ${7 * (s + g)}`} width="100%" style={{ maxWidth: cols * (s + g) * 1.4 }} role="img" aria-label="Dias com atividade">
      {cel.map((c, i) => {
        const nivel = c.n === 0 ? 0 : Math.ceil((c.n / max) * 4);
        const cores = ['var(--papel-2)', 'color-mix(in srgb, var(--naval-2) 30%, var(--papel-2))', 'color-mix(in srgb, var(--naval-2) 55%, var(--papel-2))', 'color-mix(in srgb, var(--naval-2) 78%, var(--papel-2))', 'var(--naval-2)'];
        return <rect key={i} x={Math.floor(i / 7) * (s + g)} y={(i % 7) * (s + g)} width={s} height={s} rx={3} fill={cores[nivel]}><title>{c.d.toLocaleDateString('pt-BR')}: {c.n} respostas</title></rect>;
      })}
    </svg>
  );
}
