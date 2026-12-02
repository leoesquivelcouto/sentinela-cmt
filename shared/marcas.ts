// Marcações de destaque herdadas das provas (negrito, itálico e sublinhado).
//
// Algumas bancas (a FCC, por exemplo) destacam trechos em itálico ou sublinhado e
// os itens perguntam sobre eles ("o segmento sublinhado…"). O banco guarda esses
// destaques com marcas leves no próprio texto: **negrito**, *itálico* e __sublinhado__
// (*** liga ou desliga negrito e itálico juntos). As regras abaixo só reconhecem uma
// marca quando ela abre antes de um caractere visível e fecha depois de outro, sem
// letra colada do lado de fora, para que asteriscos de nota (ex.: "tino*.") e
// lacunas ("______") continuem aparecendo como estão.

export interface Segmento { t: string; b?: boolean; i?: boolean; u?: boolean }

type Flag = 'b' | 'i' | 'u';
// Sequências inteiras de * ou _: só *, **, *** e __ são marcas; o resto (ex.: lacunas "____") é texto.
const TOKEN = /\*+|_{2,}/g;
const LETRA = /[\p{L}\p{N}]/u;
const FLAGS: Record<string, Flag[]> = { '***': ['b', 'i'], '**': ['b'], '*': ['i'], __: ['u'] };

/** Divide uma linha em trechos com estilo. Marcas sem par ficam como texto. */
export function segmentosMarcados(linha: string): Segmento[] {
  if (!linha.includes('*') && !linha.includes('__')) return [{ t: linha }];
  const toks = [...linha.matchAll(TOKEN)].filter(m => FLAGS[m[0]]).map(m => ({ s: m[0], at: m.index!, fim: m.index! + m[0].length }));
  // 1ª passada: decide quais marcas formam pares; as que sobram abertas viram texto.
  const literal = new Set<number>();
  for (let passada = 0; passada < 6; passada++) {
    const aberto: Partial<Record<Flag, number>> = {};
    toks.forEach((k, idx) => {
      if (literal.has(idx)) return;
      const antes = linha[k.at - 1] ?? '';
      const depois = linha[k.fim] ?? '';
      const podeAbrir = !LETRA.test(antes) && depois !== '' && !/\s/.test(depois);
      const podeFechar = antes !== '' && !/\s/.test(antes) && !LETRA.test(depois);
      let usado = false;
      for (const f of FLAGS[k.s]) {
        if (aberto[f] != null && podeFechar) { delete aberto[f]; usado = true; }
        else if (aberto[f] == null && podeAbrir) { aberto[f] = idx; usado = true; }
      }
      if (!usado) literal.add(idx);
    });
    const sobra = Object.values(aberto) as number[];
    if (!sobra.length) break;
    sobra.forEach(i => literal.add(i));
  }
  // 2ª passada: monta os trechos.
  const out: Segmento[] = [];
  const estado: Record<Flag, boolean> = { b: false, i: false, u: false };
  let pos = 0;
  const empurra = (t: string) => {
    if (!t) return;
    const ult = out[out.length - 1];
    const seg: Segmento = { t, ...(estado.b && { b: true }), ...(estado.i && { i: true }), ...(estado.u && { u: true }) };
    if (ult && !!ult.b === !!seg.b && !!ult.i === !!seg.i && !!ult.u === !!seg.u) ult.t += t;
    else out.push(seg);
  };
  const abertos: Partial<Record<Flag, boolean>> = {};
  toks.forEach((k, idx) => {
    empurra(linha.slice(pos, k.at));
    pos = k.fim;
    if (literal.has(idx)) { empurra(k.s); return; }
    const antes = linha[k.at - 1] ?? '';
    const depois = linha[k.fim] ?? '';
    const podeAbrir = !LETRA.test(antes) && depois !== '' && !/\s/.test(depois);
    const podeFechar = antes !== '' && !/\s/.test(antes) && !LETRA.test(depois);
    let sobra = '';
    for (const f of FLAGS[k.s]) {
      if (abertos[f] && podeFechar) { abertos[f] = false; estado[f] = false; }
      else if (!abertos[f] && podeAbrir) { abertos[f] = true; estado[f] = true; }
      else sobra += f === 'u' ? '__' : '*';
    }
    if (sobra) empurra(sobra);
  });
  empurra(linha.slice(pos));
  return out.length ? out : [{ t: '' }];
}

/** Texto sem as marcas (para listas, buscas e trechos resumidos). */
export function semMarcas(s: string): string {
  if (!s.includes('*') && !s.includes('__')) return s;
  return s.split('\n').map(l => segmentosMarcados(l).map(x => x.t).join('')).join('\n');
}
