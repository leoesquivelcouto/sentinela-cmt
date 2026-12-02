/**
 * Modelo das anotações sobre a questão (marca-texto, sublinhado, caneta, balões).
 * Tudo aqui é puro (sem DOM) para poder ser testado.
 */

export type Ferramenta = 'mao' | 'marca' | 'sublinhar' | 'caneta' | 'borracha' | 'nota';
export type Forma = 'linha' | 'elipse' | 'retangulo';

/** Trecho do texto da questão, pelo deslocamento de caracteres. */
export interface MarcaTexto { id: string; tipo: 'texto'; estilo: 'marca' | 'sublinhar'; cor: string; ini: number; fim: number }
/** Traço livre: pontos [x, y, pressão] na escala da largura-base da folha. */
export interface Traco { id: string; tipo: 'traco'; estilo: 'caneta' | 'marca'; cor: string; espessura: number; pontos: number[][]; forma?: Forma; /** veio de caneta com pressão real */ pressao?: boolean }
/** Balão com texto, ancorado em um ponto. */
export interface Nota { id: string; tipo: 'nota'; x: number; y: number; texto: string; cor: string; recolhida?: boolean }
export type Item = MarcaTexto | Traco | Nota;

/** Folha de anotações de uma questão. `largura` é a largura da área quando o primeiro desenho foi feito. */
export interface Folha { largura: number; itens: Item[] }

export const FOLHA_VAZIA: Folha = { largura: 0, itens: [] };

export const CORES_MARCA = [
  { id: 'amarelo', nome: 'Amarelo', cor: '#ffd43b' },
  { id: 'verde', nome: 'Verde', cor: '#69db7c' },
  { id: 'rosa', nome: 'Rosa', cor: '#f783ac' },
  { id: 'azul', nome: 'Azul', cor: '#4dabf7' },
  { id: 'laranja', nome: 'Laranja', cor: '#ffa94d' },
] as const;

/** 'auto' acompanha a cor do texto (grafite no tema claro, creme no escuro). */
export const CORES_CANETA = [
  { id: 'auto', nome: 'Grafite', cor: 'auto' },
  { id: 'azul', nome: 'Azul', cor: '#1c64f2' },
  { id: 'vermelho', nome: 'Vermelho', cor: '#e03131' },
  { id: 'verde', nome: 'Verde', cor: '#2b8a3e' },
  { id: 'roxo', nome: 'Roxo', cor: '#7048e8' },
] as const;

export const CORES_NOTA = ['#fff3bf', '#ffdeeb', '#d0ebff', '#d3f9d8'] as const;

export const ESPESSURAS = [2, 3.5, 6] as const;
/** Espessura do marca-texto livre (desenhado fora do texto). */
export const ESPESSURA_MARCA = 16;

export const novoId = () => Math.random().toString(36).slice(2, 10);

// ───────────────────────── marcas de texto ─────────────────────────

const ehPalavra = (c: string | undefined) => !!c && /[\p{L}\p{N}_'’-]/u.test(c);

/** Expande [ini, fim) até as bordas das palavras e apara espaços nas pontas. */
export function expandirPalavras(texto: string, ini: number, fim: number, limites: ReadonlySet<number> = new Set()): [number, number] {
  let a = Math.max(0, Math.min(ini, fim)), b = Math.min(texto.length, Math.max(ini, fim));
  if (a === b) {
    // clique em uma palavra: marca a palavra inteira
    if (!ehPalavra(texto[a]) && ehPalavra(texto[a - 1]) && !limites.has(a)) a--;
    if (!ehPalavra(texto[a])) return [a, a];
    b = a + 1;
  }
  // `limites` são os começos de parágrafo/bloco: a palavra não atravessa de um bloco para outro
  while (a > 0 && !limites.has(a) && ehPalavra(texto[a - 1]) && ehPalavra(texto[a])) a--;
  while (b < texto.length && !limites.has(b) && ehPalavra(texto[b]) && ehPalavra(texto[b - 1])) b++;
  while (a < b && /\s/.test(texto[a])) a++;
  while (b > a && /\s/.test(texto[b - 1])) b--;
  return [a, b];
}

/** Retira o intervalo [ini, fim) de uma marca, devolvendo 0, 1 ou 2 pedaços. */
function subtrair(m: MarcaTexto, ini: number, fim: number): MarcaTexto[] {
  if (fim <= m.ini || ini >= m.fim) return [m];
  const r: MarcaTexto[] = [];
  if (m.ini < ini) r.push({ ...m, fim: ini });
  if (m.fim > fim) r.push({ ...m, id: r.length ? novoId() : m.id, ini: fim });
  return r;
}

/**
 * Aplica uma marca de texto como num marca-texto de verdade:
 * - passar por cima de um trecho já marcado com a mesma cor e estilo apaga a marca (alternar);
 * - caso contrário, a nova cor substitui o que havia por baixo e funde com vizinhas da mesma cor.
 */
export function aplicarMarcaTexto(itens: Item[], nova: MarcaTexto): Item[] {
  if (nova.fim <= nova.ini) return itens;
  const mesmas = itens.filter((i): i is MarcaTexto => i.tipo === 'texto' && i.estilo === nova.estilo && i.cor === nova.cor);
  // trecho inteiramente coberto pela mesma marca → apaga
  const cobertura = mesmas.filter(m => m.ini < nova.fim && m.fim > nova.ini).sort((a, b) => a.ini - b.ini);
  let pos = nova.ini;
  for (const m of cobertura) { if (m.ini > pos) break; pos = Math.max(pos, m.fim); }
  if (pos >= nova.fim) {
    return itens.flatMap(i => (i.tipo === 'texto' && i.estilo === nova.estilo && i.cor === nova.cor ? subtrair(i, nova.ini, nova.fim) : [i]));
  }
  let ini = nova.ini, fim = nova.fim;
  const resto: Item[] = [];
  for (const i of itens) {
    if (i.tipo !== 'texto' || i.estilo !== nova.estilo) { resto.push(i); continue; }
    if (i.cor === nova.cor && i.ini <= fim && i.fim >= ini) { ini = Math.min(ini, i.ini); fim = Math.max(fim, i.fim); continue; }
    if (i.cor !== nova.cor) { resto.push(...subtrair(i, nova.ini, nova.fim)); continue; }
    resto.push(i);
  }
  return [...resto, { ...nova, ini, fim }];
}

// ───────────────────────── traços e formas ─────────────────────────

type P = number[];
const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function comprimento(pts: P[]) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += dist(pts[i - 1], pts[i]);
  return s;
}

/** Distância de p ao segmento ab. */
export function distSegmento(p: P, a: P, b: P) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** O ponto p (na escala da folha) toca o traço? */
export function tracoAtingido(t: Traco, p: P, raio: number) {
  const r = raio + (t.estilo === 'marca' ? ESPESSURA_MARCA : t.espessura) / 2;
  const pts = t.pontos;
  if (pts.length === 1) return dist(p, pts[0]) <= r;
  for (let i = 1; i < pts.length; i++) if (distSegmento(p, pts[i - 1], pts[i]) <= r) return true;
  return false;
}

/** Pontos de uma elipse fechada. */
export function pontosElipse(cx: number, cy: number, rx: number, ry: number, n = 72): number[][] {
  return Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a), 0.5]; });
}

/**
 * Reconhece uma forma desenhada à mão (segurar a caneta parada no fim do traço):
 * linha reta, elipse/círculo ou retângulo. Devolve null quando o traço não parece nenhuma delas.
 */
export function reconhecerForma(pts: P[]): { forma: Forma; pontos: number[][] } | null {
  if (pts.length < 4) return null;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const w = x1 - x0, h = y1 - y0;
  if (Math.hypot(w, h) < 24) return null;
  const L = comprimento(pts);
  const ini = pts[0], fim = pts[pts.length - 1];
  const corda = dist(ini, fim);

  // linha: quase toda a extensão está na corda e ninguém se afasta dela
  if (corda / L > 0.9) {
    const desvio = Math.max(...pts.map(p => distSegmento(p, ini, fim)));
    if (desvio < Math.max(6, corda * 0.07)) return { forma: 'linha', pontos: [[ini[0], ini[1], 0.5], [fim[0], fim[1], 0.5]] };
    return null;
  }

  // figura fechada: começo e fim próximos em relação ao tamanho
  if (corda > Math.max(w, h) * 0.3 || Math.min(w, h) < 12) return null;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = w / 2, ry = h / 2;
  const erroElipse = pts.reduce((s, p) => s + Math.abs(Math.hypot((p[0] - cx) / rx, (p[1] - cy) / ry) - 1), 0) / pts.length;
  const erroRet = pts.reduce((s, p) => s + Math.min(Math.abs(p[0] - x0) / rx, Math.abs(p[0] - x1) / rx, Math.abs(p[1] - y0) / ry, Math.abs(p[1] - y1) / ry), 0) / pts.length;
  if (erroRet < erroElipse && erroRet < 0.09) {
    return { forma: 'retangulo', pontos: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]].map(([x, y]) => [x, y, 0.5]) };
  }
  if (erroElipse < 0.14) return { forma: 'elipse', pontos: pontosElipse(cx, cy, rx, ry) };
  return null;
}

/** Arredonda pontos para gravar com pouco espaço. */
export function compactar(pts: number[][]): number[][] {
  return pts.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, Math.round((p[2] ?? 0.5) * 100) / 100]);
}

/** Remove pontos quase coincidentes (o dedo/caneta parados geram muitos). */
export function simplificar(pts: number[][], minimo = 0.6): number[][] {
  if (pts.length < 3) return pts;
  const r = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) if (dist(pts[i], r[r.length - 1]) >= minimo) r.push(pts[i]);
  r.push(pts[pts.length - 1]);
  return r;
}

// ───────────────────────── histórico ─────────────────────────

export interface Historico { passado: Folha[]; presente: Folha; futuro: Folha[] }
const LIMITE_HIST = 80;

export const historico = {
  novo: (f: Folha): Historico => ({ passado: [], presente: f, futuro: [] }),
  registrar: (h: Historico, f: Folha): Historico => (f === h.presente ? h : { passado: [...h.passado, h.presente].slice(-LIMITE_HIST), presente: f, futuro: [] }),
  /** troca o presente sem criar passo (ex.: digitar numa nota, arrastar a borracha) */
  substituir: (h: Historico, f: Folha): Historico => ({ ...h, presente: f }),
  desfazer: (h: Historico): Historico => (h.passado.length ? { passado: h.passado.slice(0, -1), presente: h.passado[h.passado.length - 1], futuro: [h.presente, ...h.futuro] } : h),
  refazer: (h: Historico): Historico => (h.futuro.length ? { passado: [...h.passado, h.presente], presente: h.futuro[0], futuro: h.futuro.slice(1) } : h),
};

// ───────────────────────── armazenamento ─────────────────────────

export const PREFIXO = 'sentinela:anot:';
const INDICE = PREFIXO + 'indice';
export const MAX_FOLHAS = 400;

/** Escolhe as chaves a descartar para manter só as `max` folhas usadas mais recentemente. */
export function aPodar(indice: Record<string, number>, max = MAX_FOLHAS): string[] {
  const ordem = Object.entries(indice).sort((a, b) => b[1] - a[1]);
  return ordem.slice(max).map(([k]) => k);
}

export function validarFolha(x: unknown): Folha {
  if (!x || typeof x !== 'object' || !Array.isArray((x as Folha).itens)) return FOLHA_VAZIA;
  const f = x as Folha;
  const itens = f.itens.filter(i => i && typeof i === 'object' && (
    (i.tipo === 'texto' && Number.isFinite(i.ini) && Number.isFinite(i.fim)) ||
    (i.tipo === 'traco' && Array.isArray(i.pontos) && i.pontos.length > 0) ||
    (i.tipo === 'nota' && Number.isFinite(i.x) && Number.isFinite(i.y))));
  return { largura: Number.isFinite(f.largura) && f.largura > 0 ? f.largura : 0, itens };
}

export function lerFolha(chave: string): Folha {
  try { const s = localStorage.getItem(PREFIXO + chave); return s ? validarFolha(JSON.parse(s)) : FOLHA_VAZIA; } catch { return FOLHA_VAZIA; }
}

export function gravarFolha(chave: string, f: Folha) {
  try {
    let indice: Record<string, number> = {};
    try { indice = JSON.parse(localStorage.getItem(INDICE) ?? '{}') ?? {}; } catch { /* índice corrompido */ }
    if (!f.itens.length) { localStorage.removeItem(PREFIXO + chave); delete indice[chave]; }
    else { localStorage.setItem(PREFIXO + chave, JSON.stringify(f)); indice[chave] = Date.now(); }
    for (const k of aPodar(indice)) { localStorage.removeItem(PREFIXO + k); delete indice[k]; }
    localStorage.setItem(INDICE, JSON.stringify(indice));
  } catch { /* armazenamento cheio ou indisponível */ }
}
