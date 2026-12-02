import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { getStroke } from 'perfect-freehand';
import { CircleHelp, Eraser, GripHorizontal, Hand, Highlighter, MessageSquare, MessageSquarePlus, Minus, PenLine, PenTool, Redo2, Trash2, Underline, Undo2, X } from 'lucide-react';
import { useApp } from '../../store.tsx';
import './anotacoes.css';
import {
  CORES_CANETA, CORES_MARCA, CORES_NOTA, ESPESSURAS, ESPESSURA_MARCA, aplicarMarcaTexto, compactar, expandirPalavras, gravarFolha, historico, lerFolha, novoId,
  reconhecerForma, simplificar, tracoAtingido, type Ferramenta, type Folha, type Item, type MarcaTexto, type Nota, type Traco,
} from './modelo.ts';
import { deslocamentoNoPonto, limitesBloco, nosTexto, retangulos, textoCompleto, type Ret } from './textoDom.ts';

// ───────────────────────── preferências (valem para todas as questões) ─────────────────────────

interface Prefs { ferramenta: Ferramenta; corMarca: string; corCaneta: string; espessura: number; soCaneta: boolean | null }
const CHAVE_PREFS = 'sentinela:anot-prefs';
const PADRAO: Prefs = { ferramenta: 'marca', corMarca: CORES_MARCA[0].cor, corCaneta: CORES_CANETA[1].cor, espessura: ESPESSURAS[1], soCaneta: null };
let prefs: Prefs = (() => { try { return { ...PADRAO, ...JSON.parse(localStorage.getItem(CHAVE_PREFS) ?? '{}') }; } catch { return PADRAO; } })();
const ouvintes = new Set<() => void>();
function mudarPrefs(p: Partial<Prefs>) {
  prefs = { ...prefs, ...p };
  try { localStorage.setItem(CHAVE_PREFS, JSON.stringify(prefs)); } catch { /* sem armazenamento */ }
  ouvintes.forEach(f => f());
}
function usePrefs() {
  return useSyncExternalStore(f => { ouvintes.add(f); return () => ouvintes.delete(f); }, () => prefs, () => prefs);
}

/** Chave liga/desliga das anotações, lembrada entre visitas. */
const CHAVE_LIGADO = 'sentinela:anot-ligado';
export function useAnotacoesLigadas(): [boolean, (v: boolean) => void] {
  const [v, setV] = useState(() => { try { return localStorage.getItem(CHAVE_LIGADO) === '1'; } catch { return false; } });
  const mudar = useCallback((x: boolean) => { setV(x); try { localStorage.setItem(CHAVE_LIGADO, x ? '1' : '0'); } catch { /* sem armazenamento */ } }, []);
  return [v, mudar];
}

// ───────────────────────── desenho ─────────────────────────

function caminho(contorno: number[][]) {
  if (contorno.length < 2) return '';
  const m = (a: number, b: number) => ((a + b) / 2).toFixed(2);
  let d = `M${contorno[0][0].toFixed(2)},${contorno[0][1].toFixed(2)} Q`;
  for (let i = 0; i < contorno.length; i++) {
    const [x0, y0] = contorno[i], [x1, y1] = contorno[(i + 1) % contorno.length];
    d += `${x0.toFixed(2)},${y0.toFixed(2)} ${m(x0, x1)},${m(y0, y1)} `;
  }
  return d + 'Z';
}

/** Caminho SVG de um traço: contorno preenchido (pressão variável) ou linha uniforme (formas). */
export function desenhoTraco(t: Pick<Traco, 'estilo' | 'espessura' | 'pontos' | 'forma' | 'pressao'>, final = true): { d: string; contorno: boolean; largura: number } {
  const largura = t.estilo === 'marca' ? ESPESSURA_MARCA : t.espessura * 1.6 + 1;
  if (t.forma) return { d: 'M' + t.pontos.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' L'), contorno: false, largura };
  const contorno = getStroke(t.pontos, {
    size: largura,
    thinning: t.estilo === 'marca' ? 0 : t.pressao ? 0.6 : 0.45,
    smoothing: 0.6, streamline: t.pressao ? 0.35 : 0.5,
    simulatePressure: t.estilo !== 'marca' && !t.pressao,
    start: { taper: t.estilo === 'marca' ? 0 : 2, cap: true }, end: { taper: t.estilo === 'marca' ? 0 : 2, cap: true },
    last: final,
  });
  return { d: caminho(contorno), contorno: true, largura };
}

const corTinta = (c: string) => (c === 'auto' ? 'var(--tinta)' : c);

function TracoSvg({ t }: { t: Traco }) {
  const { d, contorno, largura } = useMemo(() => desenhoTraco(t), [t]);
  return contorno
    ? <path d={d} fill={corTinta(t.cor)} />
    : <path d={d} fill="none" stroke={corTinta(t.cor)} strokeWidth={largura} strokeLinecap="round" strokeLinejoin="round" />;
}

// ───────────────────────── área anotável ─────────────────────────

interface Gesto {
  id: number; tipo: 'traco' | 'texto' | 'borracha' | 'nota';
  estilo: 'caneta' | 'marca'; estiloTexto: 'marca' | 'sublinhar'; cor: string; espessura: number;
  x0: number; y0: number; iniciou: boolean; interativo: boolean; caneta: boolean;
  pontos: number[][]; forma?: Traco['forma']; travado?: boolean; timer?: number;
  textoIni?: number; texto?: string; limites?: Set<number>; previa?: MarcaTexto | null; antes: Folha;
}

const INTERATIVO = 'button, a, input, textarea, select, label, [role="radio"], [role="button"]';

/**
 * Envolve a questão e deixa grifar, sublinhar, escrever à mão e colar balões por cima.
 * Toque/clique simples continua respondendo a questão; só arrastar é que anota.
 */
export function AreaAnotavel({ chave, ativo, children }: { chave: string; ativo: boolean; children: ReactNode }) {
  const { toast } = useApp();
  const p = usePrefs();
  const [h, setH] = useState(() => historico.novo(lerFolha(chave)));
  const folha = h.presente;
  const area = useRef<HTMLDivElement>(null);
  const [dim, setDim] = useState({ w: 0, h: 0 });
  const [versao, setVersao] = useState(0);
  const [previa, setPrevia] = useState<MarcaTexto | null>(null);
  const [rets, setRets] = useState<{ id: string; estilo: string; cor: string; rets: Ret[] }[]>([]);
  const [retsPrevia, setRetsPrevia] = useState<Ret[]>([]);
  const [focarNota, setFocarNota] = useState<string | null>(null);
  const [ajuda, setAjuda] = useState(false);
  const [canetaVista, setCanetaVista] = useState(false);
  const vivo = useRef<SVGPathElement>(null);
  const vivoMarca = useRef<SVGPathElement>(null);
  const escala = folha.largura && dim.w ? dim.w / folha.largura : 1;
  const soCaneta = p.soCaneta === true;

  // estado mais recente para os ouvintes nativos
  const ctx = useRef({ ativo, p, folha, escala, rets, h, soCaneta });
  ctx.current = { ativo, p, folha, escala, rets, h, soCaneta };

  // grava (com pequeno atraso) sempre que a folha muda
  const primeira = useRef(true);
  useEffect(() => {
    if (primeira.current) { primeira.current = false; return; }
    const t = setTimeout(() => gravarFolha(chave, folha), 350);
    return () => clearTimeout(t);
  }, [folha, chave]);
  useEffect(() => () => gravarFolha(chave, ctx.current.folha), [chave]);

  // tamanho da área (o texto reflui quando a tela muda, as figuras carregam etc.)
  useLayoutEffect(() => {
    const el = area.current!;
    const ro = new ResizeObserver(() => { setDim({ w: el.clientWidth, h: el.clientHeight }); setVersao(v => v + 1); });
    ro.observe(el);
    const fontes = (document as any).fonts;
    fontes?.ready?.then(() => setVersao(v => v + 1));
    return () => ro.disconnect();
  }, []);

  const raizTexto = () => area.current?.querySelector<HTMLElement>('.questao') ?? area.current!;

  // retângulos das marcas de texto
  const marcasTexto = folha.itens.filter((i): i is MarcaTexto => i.tipo === 'texto');
  useLayoutEffect(() => {
    if (!area.current) return;
    if (!marcasTexto.length) { setRets([]); return; }
    const nos = nosTexto(raizTexto());
    const origem = area.current.getBoundingClientRect();
    setRets(marcasTexto.map(m => ({ id: m.id, estilo: m.estilo, cor: m.cor, rets: retangulos(nos, m.ini, m.fim, origem) })));
  }, [folha, versao]);
  useLayoutEffect(() => {
    if (!previa || !area.current) { setRetsPrevia([]); return; }
    setRetsPrevia(retangulos(nosTexto(raizTexto()), previa.ini, previa.fim, area.current.getBoundingClientRect()));
  }, [previa]);

  const registrar = useCallback((f: Folha) => setH(x => historico.registrar(x, f)), []);
  const substituir = useCallback((f: Folha) => setH(x => historico.substituir(x, f)), []);
  /** fecha um passo do histórico iniciado com `antes` (borracha, arrastar nota, digitar) */
  const confirmar = useCallback((antes: Folha) => setH(x => (x.presente === antes ? x : { passado: [...x.passado, antes].slice(-80), presente: x.presente, futuro: [] })), []);
  const comItens = (f: Folha, itens: Item[], largura?: number): Folha => ({ largura: f.largura || largura || 0, itens });

  const desfazer = () => setH(historico.desfazer);
  const refazer = () => setH(historico.refazer);
  const limpar = () => { if (folha.itens.length) { registrar({ ...folha, itens: [] }); toast('Anotações desta questão apagadas. Use Desfazer para recuperar.'); } };

  // atalhos de teclado
  useEffect(() => {
    if (!ativo) return;
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const t = e.key.toLowerCase();
      if (t === 'z' && !e.shiftKey) { e.preventDefault(); desfazer(); }
      else if ((t === 'z' && e.shiftKey) || t === 'y') { e.preventDefault(); refazer(); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [ativo]);

  // ── gestos ──
  useEffect(() => {
    const el = area.current!;
    let g: Gesto | null = null;
    let suprimirClique = false;
    const toques = new Map<number, { x: number; y: number }>();
    let pan: { x: number; y: number } | null = null;
    let canetaAbaixada = false;

    const pontoFolha = (cx: number, cy: number, pressao: number): number[] => {
      const r = el.getBoundingClientRect(); const e = ctx.current.escala;
      return [(cx - r.left) / e, (cy - r.top) / e, pressao];
    };
    const desenharVivo = () => {
      if (!g || g.tipo !== 'traco') return;
      const alvo = g.estilo === 'marca' ? vivoMarca.current : vivo.current;
      if (!alvo) return;
      const { d, contorno, largura } = desenhoTraco({ estilo: g.estilo, espessura: g.espessura, pontos: g.pontos, forma: g.forma, pressao: g.caneta }, false);
      alvo.setAttribute('d', d);
      alvo.setAttribute('fill', contorno ? corTinta(g.cor) : 'none');
      alvo.setAttribute('stroke', contorno ? 'none' : corTinta(g.cor));
      alvo.setAttribute('stroke-width', String(largura));
    };
    const limparVivo = () => { vivo.current?.setAttribute('d', ''); vivoMarca.current?.setAttribute('d', ''); };
    const cancelar = () => { if (g?.timer) clearTimeout(g.timer); g = null; limparVivo(); setPrevia(null); };

    const apagarEm = (cx: number, cy: number) => {
      if (!g) return;
      const { folha: f, escala: e, rets: rs } = ctx.current;
      const pt = pontoFolha(cx, cy, 0);
      const r = el.getBoundingClientRect(); const px = cx - r.left, py = cy - r.top;
      const fora = new Set<string>();
      for (const i of f.itens) if (i.tipo === 'traco' && tracoAtingido(i, pt, 10 / e)) fora.add(i.id);
      for (const m of rs) if (m.rets.some(q => px >= q.x - 4 && px <= q.x + q.w + 4 && py >= q.y - 4 && py <= q.y + q.h + 4)) fora.add(m.id);
      if (fora.size) { const nf = { ...f, itens: f.itens.filter(i => !fora.has(i.id)) }; ctx.current.folha = nf; substituir(nf); }
    };

    const tentarForma = () => {
      if (!g || g.tipo !== 'traco' || g.travado || g.pontos.length < 6) return;
      const r = reconhecerForma(g.pontos);
      if (!r) return;
      g.pontos = r.pontos; g.forma = r.forma; g.travado = true;
      desenharVivo();
      try { navigator.vibrate?.(8); } catch { /* sem vibração */ }
    };

    const iniciar = (ev: PointerEvent) => {
      if (!g) return;
      g.iniciou = true;
      try { el.setPointerCapture(ev.pointerId); } catch { /* ponteiro já liberado */ }
      if (g.tipo === 'texto') {
        const nos = nosTexto(raizTexto());
        const o = deslocamentoNoPonto(raizTexto(), nos, g.x0, g.y0);
        if (o?.sobreTexto) { g.textoIni = o.offset; g.texto = textoCompleto(nos); g.limites = limitesBloco(nos); }
        else {
          // fora do texto: o marca-texto vira traço livre; o sublinhado vira caneta
          g.tipo = 'traco';
          g.estilo = g.estiloTexto === 'marca' ? 'marca' : 'caneta';
          if (g.estiloTexto === 'sublinhar') g.espessura = ESPESSURAS[1];
        }
      }
    };

    const mover = (ev: PointerEvent) => {
      if (!g) return;
      if (g.tipo === 'traco') {
        if (g.travado) return;
        const evs = (ev as any).getCoalescedEvents?.() as PointerEvent[] | undefined;
        for (const e of evs?.length ? evs : [ev]) g.pontos.push(pontoFolha(e.clientX, e.clientY, g.caneta ? (e.pressure || 0.5) : 0.5));
        desenharVivo();
        if (g.timer) clearTimeout(g.timer);
        g.timer = window.setTimeout(tentarForma, 550);
      } else if (g.tipo === 'texto' && g.textoIni != null && g.texto != null) {
        const o = deslocamentoNoPonto(raizTexto(), nosTexto(raizTexto()), ev.clientX, ev.clientY, 30);
        if (!o) return;
        const [a, b] = expandirPalavras(g.texto, g.textoIni, o.offset, g.limites);
        g.previa = b > a ? { id: 'previa', tipo: 'texto', estilo: g.estiloTexto, cor: g.cor, ini: a, fim: b } : null;
        setPrevia(g.previa);
      } else if (g.tipo === 'borracha') apagarEm(ev.clientX, ev.clientY);
    };

    const down = (ev: PointerEvent) => {
      const c = ctx.current;
      if (ev.pointerType === 'pen') {
        canetaAbaixada = true;
        setCanetaVista(true);
        if (c.p.soCaneta == null) { mudarPrefs({ soCaneta: true }); toast('Caneta detectada: agora só a caneta escreve e o dedo continua rolando a página.'); }
      }
      const alvo = ev.target as HTMLElement;
      if (!c.ativo || alvo.closest('.anot-nota, .anot-barra')) return;
      if (ev.pointerType === 'touch') {
        toques.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        if (c.soCaneta || c.p.ferramenta === 'mao') return;
        if (toques.size >= 2) { cancelar(); pan = mediaToques(); return; }
      }
      if (c.p.ferramenta === 'mao' && !(ev.buttons & 32)) return;
      if (ev.pointerType === 'mouse' && ev.button !== 0 && ev.button !== 2) return;
      // botão-borracha da caneta (S Pen, Surface) ou botão direito do mouse
      const borracha = c.p.ferramenta === 'borracha' || (ev.buttons & 32) !== 0 || ev.button === 5 || (ev.pointerType === 'mouse' && ev.button === 2);
      const f = borracha ? 'borracha' : c.p.ferramenta;
      const caneta = ev.pointerType === 'pen';
      g = {
        id: ev.pointerId, tipo: f === 'borracha' ? 'borracha' : f === 'nota' ? 'nota' : f === 'caneta' ? 'traco' : 'texto',
        estilo: f === 'caneta' ? 'caneta' : 'marca', estiloTexto: f === 'sublinhar' ? 'sublinhar' : 'marca',
        cor: f === 'marca' ? c.p.corMarca : c.p.corCaneta, espessura: c.p.espessura,
        x0: ev.clientX, y0: ev.clientY, iniciou: false, interativo: !!alvo.closest(INTERATIVO), caneta,
        pontos: [pontoFolha(ev.clientX, ev.clientY, caneta ? (ev.pressure || 0.5) : 0.5)], antes: c.folha,
      };
      if (ev.pointerType === 'mouse' && !alvo.closest('input, textarea, select')) ev.preventDefault(); // sem seleção nativa de texto
      if (g.tipo === 'borracha') { iniciar(ev); apagarEm(ev.clientX, ev.clientY); }
    };

    const move = (ev: PointerEvent) => {
      if (ev.pointerType === 'touch' && toques.has(ev.pointerId)) {
        toques.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        if (pan) { const m = mediaToques(); window.scrollBy(pan.x - m.x, pan.y - m.y); pan = m; return; }
      }
      if (!g || g.id !== ev.pointerId) return;
      if (!g.iniciou) {
        if (Math.hypot(ev.clientX - g.x0, ev.clientY - g.y0) < (g.caneta ? 2 : 5)) return;
        iniciar(ev);
      }
      mover(ev);
    };

    const up = (ev: PointerEvent) => {
      if (ev.pointerType === 'pen') canetaAbaixada = false;
      if (ev.pointerType === 'touch') { toques.delete(ev.pointerId); if (toques.size < 2) pan = null; }
      if (!g || g.id !== ev.pointerId) return;
      const c = ctx.current;
      const ge = g; g = null;
      if (ge.timer) clearTimeout(ge.timer);
      const largura = el.clientWidth;
      if (!ge.iniciou) {
        // toque simples: responde normalmente, exceto com o balão (cria nota) ou com a caneta fora de botões (ponto)
        const notaAberta = (document.activeElement as HTMLElement | null)?.closest?.('.anot-nota');
        if (ge.tipo === 'nota' && notaAberta) {
          // tocar fora de um balão que está sendo escrito só o fecha, não cria outro
          (document.activeElement as HTMLElement).blur(); suprimirClique = true;
        } else if (ge.tipo === 'nota' && !ge.interativo) {
          const [x, y] = ge.pontos[0];
          const n: Nota = { id: novoId(), tipo: 'nota', x, y, texto: '', cor: CORES_NOTA[0] };
          registrar(comItens(c.folha, [...c.folha.itens, n], largura));
          setFocarNota(n.id); suprimirClique = true;
        } else if (ge.tipo === 'traco' && ge.estilo === 'caneta' && !ge.interativo) {
          const t: Traco = { id: novoId(), tipo: 'traco', estilo: 'caneta', cor: ge.cor, espessura: ge.espessura, pontos: compactar(ge.pontos), pressao: ge.caneta };
          registrar(comItens(c.folha, [...c.folha.itens, t], largura));
        }
        limparVivo();
        return;
      }
      suprimirClique = true;
      setTimeout(() => { suprimirClique = false; }, 400);
      if (ge.tipo === 'traco') {
        const pts = ge.forma ? ge.pontos : simplificar(ge.pontos);
        const t: Traco = { id: novoId(), tipo: 'traco', estilo: ge.estilo, cor: ge.cor, espessura: ge.espessura, pontos: compactar(pts), forma: ge.forma, pressao: ge.caneta };
        registrar(comItens(c.folha, [...c.folha.itens, t], largura));
        // o traço já está no estado; apaga a prévia no próximo quadro para não piscar
        requestAnimationFrame(limparVivo);
      } else if (ge.tipo === 'texto') {
        if (ge.previa) registrar(comItens(c.folha, aplicarMarcaTexto(c.folha.itens, { ...ge.previa, id: novoId() }), largura));
        setPrevia(null);
      } else if (ge.tipo === 'borracha') confirmar(ge.antes);
    };

    const cancel = (ev: PointerEvent) => {
      if (ev.pointerType === 'touch') { toques.delete(ev.pointerId); if (toques.size < 2) pan = null; }
      if (ev.pointerType === 'pen') canetaAbaixada = false;
      if (g && g.id === ev.pointerId) { if (g.tipo === 'borracha') confirmar(g.antes); cancelar(); }
    };

    const mediaToques = () => { const v = [...toques.values()]; return { x: v.reduce((s, t) => s + t.x, 0) / v.length, y: v.reduce((s, t) => s + t.y, 0) / v.length }; };

    // o clique que encerra um traço não deve marcar a alternativa embaixo
    const clique = (ev: MouseEvent) => { if (suprimirClique) { suprimirClique = false; ev.preventDefault(); ev.stopPropagation(); } };
    // a caneta não rola a página (no iPad ela é "stylus"; no Android o pointerdown da caneta vem antes)
    const toqueMove = (ev: TouchEvent) => {
      const c = ctx.current;
      if (!c.ativo || c.p.ferramenta === 'mao') return;
      const stylus = [...ev.touches].some(t => (t as any).touchType === 'stylus');
      if ((canetaAbaixada || stylus || g?.iniciou) && ev.cancelable) ev.preventDefault();
    };
    const menu = (ev: MouseEvent) => { if (ctx.current.ativo && ctx.current.p.ferramenta !== 'mao' && !(ev.target as HTMLElement).closest('textarea, input')) ev.preventDefault(); };
    // duplo clique numa palavra com marca-texto/sublinhado marca a palavra inteira
    const duplo = (ev: MouseEvent) => {
      const c = ctx.current;
      if (!c.ativo || (c.p.ferramenta !== 'marca' && c.p.ferramenta !== 'sublinhar') || (ev.target as HTMLElement).closest('.anot-nota, .anot-barra')) return;
      const nos = nosTexto(raizTexto());
      const o = deslocamentoNoPonto(raizTexto(), nos, ev.clientX, ev.clientY);
      if (!o?.sobreTexto) return;
      const [a, b] = expandirPalavras(textoCompleto(nos), o.offset, o.offset, limitesBloco(nos));
      if (b <= a) return;
      window.getSelection()?.removeAllRanges();
      const estilo = c.p.ferramenta === 'marca' ? 'marca' : 'sublinhar';
      registrar(comItens(c.folha, aplicarMarcaTexto(c.folha.itens, { id: novoId(), tipo: 'texto', estilo, cor: estilo === 'marca' ? c.p.corMarca : c.p.corCaneta, ini: a, fim: b }), el.clientWidth));
    };

    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', cancel);
    el.addEventListener('click', clique, true);
    el.addEventListener('dblclick', duplo);
    el.addEventListener('contextmenu', menu);
    el.addEventListener('touchmove', toqueMove, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', cancel);
      el.removeEventListener('click', clique, true);
      el.removeEventListener('dblclick', duplo);
      el.removeEventListener('contextmenu', menu);
      el.removeEventListener('touchmove', toqueMove);
    };
  }, []);

  const tracos = folha.itens.filter((i): i is Traco => i.tipo === 'traco');
  const notas = folha.itens.filter((i): i is Nota => i.tipo === 'nota');
  const desenhando = ativo && p.ferramenta !== 'mao';

  const mudarNota = (id: string, m: Partial<Nota>, passo = false) => {
    const nf = { ...folha, itens: folha.itens.map(i => (i.id === id ? { ...i, ...m } as Nota : i)) };
    passo ? registrar(nf) : substituir(nf);
  };
  const excluirNota = (id: string) => registrar({ ...folha, itens: folha.itens.filter(i => i.id !== id) });

  return (
    <>
      {ativo && (
        <BarraAnotacao p={p} ajuda={ajuda} setAjuda={setAjuda} canetaVista={canetaVista}
          podeDesfazer={h.passado.length > 0} podeRefazer={h.futuro.length > 0} temItens={folha.itens.length > 0}
          desfazer={desfazer} refazer={refazer} limpar={limpar} />
      )}
      <div ref={area} className={`anot-area ${desenhando ? `desenhando ferr-${p.ferramenta}` : ''} ${desenhando && !soCaneta ? 'toque-desenha' : ''}`} data-testid="area-anotavel">
        {children}
        <svg className="anot-camada anot-marcas" width={dim.w} height={dim.h} aria-hidden>
          {rets.flatMap(m => m.rets.map((r, i) => m.estilo === 'marca'
            ? <rect key={m.id + i} x={r.x - 1.5} y={r.y + r.h * 0.08} width={r.w + 3} height={r.h * 0.88} rx={3} fill={m.cor} className="anot-grifo" />
            : <rect key={m.id + i} x={r.x} y={r.y + r.h - 2.5} width={r.w} height={2.2} rx={1.1} fill={corTinta(m.cor)} className="anot-sublinha" />))}
          {previa && retsPrevia.map((r, i) => previa.estilo === 'marca'
            ? <rect key={'p' + i} x={r.x - 1.5} y={r.y + r.h * 0.08} width={r.w + 3} height={r.h * 0.88} rx={3} fill={previa.cor} className="anot-grifo previa" />
            : <rect key={'p' + i} x={r.x} y={r.y + r.h - 2.5} width={r.w} height={2.2} rx={1.1} fill={corTinta(previa.cor)} className="anot-sublinha" />)}
          <g transform={`scale(${escala})`}>
            {tracos.filter(t => t.estilo === 'marca').map(t => <g key={t.id} className="anot-grifo"><TracoSvg t={t} /></g>)}
            <path ref={vivoMarca} className="anot-grifo anot-vivo" />
          </g>
        </svg>
        <svg className="anot-camada anot-tinta" width={dim.w} height={dim.h} aria-hidden>
          <g transform={`scale(${escala})`}>
            {tracos.filter(t => t.estilo === 'caneta').map(t => <TracoSvg key={t.id} t={t} />)}
            <path ref={vivo} className="anot-vivo" />
          </g>
        </svg>
        {notas.map(n => (
          <Balao key={n.id} n={n} escala={escala} largura={dim.w} focar={focarNota === n.id} aoFocar={() => setFocarNota(null)}
            mudar={mudarNota} excluir={excluirNota} confirmar={confirmar} folha={folha} />
        ))}
      </div>
    </>
  );
}

// ───────────────────────── balão ─────────────────────────

function Balao({ n, escala, largura, focar, aoFocar, mudar, excluir, confirmar, folha }: {
  n: Nota; escala: number; largura: number; focar: boolean; aoFocar: () => void;
  mudar: (id: string, m: Partial<Nota>, passo?: boolean) => void; excluir: (id: string) => void; confirmar: (antes: Folha) => void; folha: Folha;
}) {
  const txt = useRef<HTMLTextAreaElement>(null);
  const antes = useRef<Folha | null>(null);
  const folhaRef = useRef(folha); folhaRef.current = folha;
  useEffect(() => { if (focar) { txt.current?.focus({ preventScroll: true }); aoFocar(); } }, [focar]);
  useLayoutEffect(() => { const t = txt.current; if (t) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; } }, [n.texto, n.recolhida]);
  const x = n.x * escala, y = n.y * escala;
  const larg = Math.min(240, Math.max(160, largura - 24));
  const deslocar = Math.max(0, Math.min(x - 18, largura - larg - 4));
  const arrastar = (ev: React.PointerEvent) => {
    if ((ev.target as HTMLElement).closest('button')) return;
    ev.preventDefault();
    const el = ev.currentTarget as HTMLElement;
    el.setPointerCapture(ev.pointerId);
    const ini = { cx: ev.clientX, cy: ev.clientY, x: n.x, y: n.y };
    const inicial = folhaRef.current;
    let moveu = false;
    const mv = (e: PointerEvent) => {
      const dx = (e.clientX - ini.cx) / escala, dy = (e.clientY - ini.cy) / escala;
      if (!moveu && Math.hypot(dx, dy) < 3) return;
      moveu = true;
      mudar(n.id, { x: Math.max(0, ini.x + dx), y: Math.max(0, ini.y + dy) });
    };
    const fim = () => {
      el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', fim); el.removeEventListener('pointercancel', fim);
      if (moveu) confirmar(inicial); else if (n.recolhida) mudar(n.id, { recolhida: false }, true);
    };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', fim); el.addEventListener('pointercancel', fim);
  };
  const proxCor = CORES_NOTA[(CORES_NOTA.indexOf(n.cor as any) + 1) % CORES_NOTA.length];

  if (n.recolhida) {
    return (
      <div className="anot-nota recolhida" style={{ left: x - 14, top: y - 14, '--nota': n.cor } as CSSProperties} onPointerDown={arrastar}
        role="button" tabIndex={0} aria-label="Abrir balão" title={n.texto || 'Balão'} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') mudar(n.id, { recolhida: false }, true); }}>
        <MessageSquare size={15} />
      </div>
    );
  }
  return (
    <div className="anot-nota" style={{ left: deslocar, top: y + 12, width: larg, '--nota': n.cor, '--bico': `${Math.max(10, Math.min(larg - 20, x - deslocar - 7))}px` } as CSSProperties}>
      <div className="anot-nota-cab" onPointerDown={arrastar} title="Arraste para mover">
        <GripHorizontal size={15} aria-hidden />
        <span className="crescer" />
        <button type="button" className="anot-nota-cor" style={{ background: proxCor }} onClick={() => mudar(n.id, { cor: proxCor }, true)} aria-label="Trocar cor do balão" title="Trocar cor" />
        <button type="button" onClick={() => mudar(n.id, { recolhida: true }, true)} aria-label="Recolher balão" title="Recolher"><Minus size={14} /></button>
        <button type="button" onClick={() => excluir(n.id)} aria-label="Excluir balão" title="Excluir"><X size={14} /></button>
      </div>
      <textarea ref={txt} rows={2} value={n.texto} placeholder="Escreva sua anotação…" aria-label="Texto do balão"
        onFocus={() => { antes.current = folhaRef.current; }}
        onChange={e => mudar(n.id, { texto: e.target.value })}
        onBlur={() => {
          if (!n.texto.trim()) { excluir(n.id); return; }
          if (antes.current) confirmar(antes.current);
          antes.current = null;
        }} />
    </div>
  );
}

// ───────────────────────── barra de ferramentas ─────────────────────────

const FERRAMENTAS: { id: Ferramenta; nome: string; icone: ReactNode; dica: string }[] = [
  { id: 'mao', nome: 'Responder', icone: <Hand size={18} />, dica: 'Só responder e rolar, sem anotar' },
  { id: 'marca', nome: 'Marca-texto', icone: <Highlighter size={18} />, dica: 'Arraste sobre o texto para grifar' },
  { id: 'sublinhar', nome: 'Sublinhar', icone: <Underline size={18} />, dica: 'Arraste sobre o texto para sublinhar' },
  { id: 'caneta', nome: 'Caneta', icone: <PenLine size={18} />, dica: 'Escreva e desenhe à mão livre' },
  { id: 'borracha', nome: 'Borracha', icone: <Eraser size={18} />, dica: 'Passe por cima para apagar' },
  { id: 'nota', nome: 'Balão', icone: <MessageSquarePlus size={18} />, dica: 'Toque onde quer colar um balão' },
];

function BarraAnotacao({ p, ajuda, setAjuda, canetaVista, podeDesfazer, podeRefazer, temItens, desfazer, refazer, limpar }: {
  p: Prefs; ajuda: boolean; setAjuda: (v: boolean) => void; canetaVista: boolean; podeDesfazer: boolean; podeRefazer: boolean; temItens: boolean;
  desfazer: () => void; refazer: () => void; limpar: () => void;
}) {
  const toqueGrosso = useMemo(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse), (any-pointer: coarse)').matches, []);
  const cores = p.ferramenta === 'marca' ? CORES_MARCA : p.ferramenta === 'caneta' || p.ferramenta === 'sublinhar' ? CORES_CANETA : null;
  const corAtual = p.ferramenta === 'marca' ? p.corMarca : p.corCaneta;
  return (
    <div className="anot-barra" data-testid="barra-anotacao">
     <div className="anot-linha" role="toolbar" aria-label="Ferramentas de anotação">
      <div className="anot-grupo">
        {FERRAMENTAS.map(f => (
          <button key={f.id} type="button" className="anot-ferr" aria-pressed={p.ferramenta === f.id} onClick={() => mudarPrefs({ ferramenta: f.id })}
            title={`${f.nome} — ${f.dica}`} aria-label={f.nome}
            style={f.id === 'marca' ? { '--sub': p.corMarca } as CSSProperties : f.id === 'caneta' || f.id === 'sublinhar' ? { '--sub': corTinta(p.corCaneta) } as CSSProperties : undefined}>
            {f.icone}<span className="anot-rot">{f.nome}</span>
          </button>
        ))}
      </div>
      {cores && (
        <div className="anot-grupo anot-cores" role="radiogroup" aria-label="Cor">
          {cores.map(c => (
            <button key={c.id} type="button" role="radio" aria-checked={corAtual === c.cor} aria-label={c.nome} title={c.nome}
              className={`anot-cor ${c.cor === 'auto' ? 'auto' : ''}`} style={{ '--c': corTinta(c.cor) } as CSSProperties}
              onClick={() => mudarPrefs(p.ferramenta === 'marca' ? { corMarca: c.cor } : { corCaneta: c.cor })} />
          ))}
        </div>
      )}
      {p.ferramenta === 'caneta' && (
        <div className="anot-grupo" role="radiogroup" aria-label="Espessura">
          {ESPESSURAS.map((e, i) => (
            <button key={e} type="button" role="radio" aria-checked={p.espessura === e} className="anot-esp" aria-label={['Fina', 'Média', 'Grossa'][i]} title={['Fina', 'Média', 'Grossa'][i]}
              onClick={() => mudarPrefs({ espessura: e })}><span style={{ width: e * 1.6 + 2, height: e * 1.6 + 2, background: corTinta(p.corCaneta) }} /></button>
          ))}
        </div>
      )}
      <div className="anot-grupo">
        <button type="button" className="anot-ferr" onClick={desfazer} disabled={!podeDesfazer} aria-label="Desfazer" title="Desfazer (Ctrl+Z)"><Undo2 size={18} /></button>
        <button type="button" className="anot-ferr" onClick={refazer} disabled={!podeRefazer} aria-label="Refazer" title="Refazer (Ctrl+Shift+Z)"><Redo2 size={18} /></button>
        <button type="button" className="anot-ferr" onClick={limpar} disabled={!temItens} aria-label="Apagar tudo nesta questão" title="Apagar tudo nesta questão"><Trash2 size={18} /></button>
      </div>
      {(canetaVista || toqueGrosso) && (
        <button type="button" className="anot-chip" aria-pressed={p.soCaneta === true} onClick={() => mudarPrefs({ soCaneta: !(p.soCaneta === true) })}
          title={p.soCaneta ? 'Só a caneta escreve; o dedo rola e responde' : 'O dedo também escreve; role com dois dedos'}>
          <PenTool size={15} />{p.soCaneta ? 'Só caneta' : 'Dedo escreve'}
        </button>
      )}
      <button type="button" className="anot-ferr" aria-expanded={ajuda} onClick={() => setAjuda(!ajuda)} aria-label="Como usar" title="Como usar"><CircleHelp size={18} /></button>
     </div>
      {ajuda && (
        <div className="anot-ajuda" role="note">
          <ul>
            <li><strong>Toque ou clique</strong> responde normalmente; <strong>arrastar</strong> é que anota.</li>
            <li><strong>Marca-texto e sublinhado</strong> grudam no texto e acompanham a tela; duplo clique marca uma palavra. Passar de novo com a mesma cor apaga.</li>
            <li><strong>Caneta:</strong> escreva à vontade. Segure parado no fim do traço e ele vira <strong>linha, círculo ou retângulo</strong>.</li>
            <li><strong>Balão:</strong> toque onde quer a nota; arraste pela alça, recolha ou troque a cor. No iPad, dá para escrever nele com o Apple Pencil (Rabiscar).</li>
            <li><strong>Com caneta</strong> (Apple Pencil, S Pen), só ela escreve e a mão apoiada não risca. <strong>Com o dedo</strong>, role com dois dedos.</li>
            <li>No computador: botão direito apaga, Ctrl+Z desfaz. Botão-borracha da caneta também apaga.</li>
            <li>As anotações ficam salvas neste aparelho, em cada questão deste simulado.</li>
          </ul>
        </div>
      )}
    </div>
  );
}
