/**
 * Ponte entre o texto da questão no DOM e os deslocamentos de caracteres das marcas.
 * Botões, letras das alternativas e o quadro de gabarito ficam de fora da contagem,
 * para que as marcas não "andem" quando a tela muda (ex.: a letra vira um ✓ ao revelar).
 */

const IGNORAR = '[data-anot-ignorar], .btn, .ce-btn, .letra, .feedback, .resolucao, .questao-meta, svg';

export function nosTexto(raiz: HTMLElement): Text[] {
  const r: Text[] = [];
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.parentElement?.closest(IGNORAR) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = w.nextNode(); n; n = w.nextNode()) r.push(n as Text);
  return r;
}

const BLOCO = 'p, li, h1, h2, h3, h4, h5, h6, div, button, td, th, blockquote, figcaption, ol, ul, article';

/** Deslocamentos em que começa um novo bloco (parágrafo, alternativa, título...). */
export function limitesBloco(nos: Text[]): Set<number> {
  const r = new Set<number>();
  let pos = 0, anterior: Element | null | undefined;
  for (const n of nos) {
    const b = n.parentElement?.closest(BLOCO);
    if (anterior !== undefined && b !== anterior) r.add(pos);
    anterior = b; pos += n.data.length;
  }
  return r;
}

export function textoCompleto(nos: Text[]) {
  return nos.map(n => n.data).join('');
}

/** Posição do cursor de texto sob o ponto (x, y) da janela. */
function cursorNoPonto(x: number, y: number): { no: Node; offset: number } | null {
  const d = document as any;
  if (d.caretPositionFromPoint) {
    const p = d.caretPositionFromPoint(x, y);
    return p ? { no: p.offsetNode, offset: p.offset } : null;
  }
  if (d.caretRangeFromPoint) {
    const r: Range | null = d.caretRangeFromPoint(x, y);
    return r ? { no: r.startContainer, offset: r.startOffset } : null;
  }
  return null;
}

/**
 * Deslocamento de caractere sob o ponto, e se o ponto está mesmo em cima de texto
 * (e não numa margem, onde o navegador devolve o caractere mais próximo).
 */
export function deslocamentoNoPonto(raiz: HTMLElement, nos: Text[], x: number, y: number, folga = 6): { offset: number; sobreTexto: boolean } | null {
  const c = cursorNoPonto(x, y);
  if (!c || !(c.no instanceof Text)) return null;
  const idx = nos.indexOf(c.no);
  if (idx < 0 || !raiz.contains(c.no)) return null;
  let base = 0;
  for (let i = 0; i < idx; i++) base += nos[i].data.length;
  // confere se o ponto cai sobre o caractere (ou o vizinho) com uma pequena folga
  let sobreTexto = false;
  const rg = document.createRange();
  for (const o of [c.offset - 1, c.offset]) {
    if (o < 0 || o >= c.no.data.length) continue;
    rg.setStart(c.no, o); rg.setEnd(c.no, o + 1);
    for (const r of rg.getClientRects()) {
      if (x >= r.left - folga && x <= r.right + folga && y >= r.top - folga && y <= r.bottom + folga) { sobreTexto = true; break; }
    }
    if (sobreTexto) break;
  }
  return { offset: base + c.offset, sobreTexto };
}

/** Converte [ini, fim) em um Range do DOM. */
export function rangeDe(nos: Text[], ini: number, fim: number): Range | null {
  const r = document.createRange();
  let pos = 0, achouIni = false;
  for (const n of nos) {
    const l = n.data.length;
    if (!achouIni && ini <= pos + l) { r.setStart(n, Math.max(0, ini - pos)); achouIni = true; }
    if (achouIni && fim <= pos + l) { r.setEnd(n, Math.max(0, fim - pos)); return r; }
    pos += l;
  }
  return achouIni ? (r.setEnd(nos[nos.length - 1], nos[nos.length - 1].data.length), r) : null;
}

export interface Ret { x: number; y: number; w: number; h: number }

/**
 * Retângulos (relativos a `origem`) cobertos pelo trecho, juntando os pedaços da mesma linha
 * para o marca-texto sair contínuo, sem emendas entre palavras com estilos diferentes.
 */
export function retangulos(nos: Text[], ini: number, fim: number, origem: DOMRect): Ret[] {
  // um Range por nó de texto: o Range inteiro também devolveria as caixas dos <p>/<li> cobertos
  const brutos: DOMRect[] = [];
  const rg = document.createRange();
  let pos = 0;
  for (const n of nos) {
    const l = n.data.length;
    const a = Math.max(ini, pos), b = Math.min(fim, pos + l);
    if (a < b) {
      rg.setStart(n, a - pos); rg.setEnd(n, b - pos);
      for (const r of rg.getClientRects()) if (r.width > 0.5 && r.height > 0.5) brutos.push(r);
    }
    pos += l;
    if (pos >= fim) break;
  }
  const linhas: Ret[] = [];
  for (const r of brutos) {
    const x = r.left - origem.left, y = r.top - origem.top;
    const l = linhas.find(a => Math.abs(a.y + a.h / 2 - (y + r.height / 2)) < Math.min(a.h, r.height) * 0.5 && x <= a.x + a.w + 14 && x + r.width >= a.x - 14);
    if (l) {
      const x0 = Math.min(l.x, x), x1 = Math.max(l.x + l.w, x + r.width);
      const y0 = Math.min(l.y, y), y1 = Math.max(l.y + l.h, y + r.height);
      Object.assign(l, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
    } else linhas.push({ x, y, w: r.width, h: r.height });
  }
  return linhas;
}
