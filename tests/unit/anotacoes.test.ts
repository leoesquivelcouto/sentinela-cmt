import { describe, expect, it } from 'vitest';
import {
  aPodar, aplicarMarcaTexto, expandirPalavras, historico, pontosElipse, reconhecerForma, simplificar, tracoAtingido, validarFolha,
  type Item, type MarcaTexto, type Traco,
} from '../../web/src/components/anotacoes/modelo.ts';

const marca = (ini: number, fim: number, cor = 'amarelo', estilo: 'marca' | 'sublinhar' = 'marca'): MarcaTexto => ({ id: `${cor}${ini}-${fim}`, tipo: 'texto', estilo, cor, ini, fim });
const intervalos = (l: Item[]) => l.filter((i): i is MarcaTexto => i.tipo === 'texto').map(i => [i.cor, i.ini, i.fim]).sort((a, b) => +a[1] - +b[1]);

describe('anotações: palavras', () => {
  const t = 'Os servidores públicos.Art. 37 da CF';
  it('expande até as bordas das palavras e apara espaços', () => {
    expect(expandirPalavras(t, 5, 9)).toEqual([3, 13]); // "servidores"
    expect(t.slice(...expandirPalavras(t, 1, 15))).toBe('Os servidores públicos');
  });
  it('clique numa palavra marca a palavra inteira', () => {
    expect(t.slice(...expandirPalavras(t, 17, 17))).toBe('públicos');
  });
  it('não atravessa o começo de outro bloco (título → parágrafo)', () => {
    const s = 'Texto 18A-T1A sistematização';
    expect(s.slice(...expandirPalavras(s, 12, 20, new Set([12])))).toBe('A sistematização');
    expect(s.slice(...expandirPalavras(s, 12, 20))).toBe('18A-T1A sistematização');
  });
});

describe('anotações: marca-texto', () => {
  it('funde trechos da mesma cor que se tocam', () => {
    const l = aplicarMarcaTexto([marca(0, 10)], marca(8, 20));
    expect(intervalos(l)).toEqual([['amarelo', 0, 20]]);
  });
  it('passar de novo com a mesma cor apaga só aquele pedaço', () => {
    const l = aplicarMarcaTexto([marca(0, 30)], marca(10, 20));
    expect(intervalos(l)).toEqual([['amarelo', 0, 10], ['amarelo', 20, 30]]);
  });
  it('outra cor substitui a de baixo', () => {
    const l = aplicarMarcaTexto([marca(0, 30)], marca(10, 20, 'verde'));
    expect(intervalos(l)).toEqual([['amarelo', 0, 10], ['verde', 10, 20], ['amarelo', 20, 30]]);
  });
  it('sublinhado e marca-texto convivem no mesmo trecho', () => {
    const l = aplicarMarcaTexto([marca(0, 30)], marca(5, 25, 'azul', 'sublinhar'));
    expect(l).toHaveLength(2);
  });
});

describe('anotações: formas', () => {
  it('reconhece linha reta', () => {
    const pts = Array.from({ length: 30 }, (_, i) => [i * 5, 100 + Math.sin(i) * 1.5, .5]);
    expect(reconhecerForma(pts)?.forma).toBe('linha');
  });
  it('reconhece círculo/elipse desenhado à mão', () => {
    const pts = pontosElipse(100, 100, 60, 35, 40).map(([x, y], i) => [x + Math.sin(i * 1.7) * 2, y + Math.cos(i * 1.3) * 2, .5]);
    expect(reconhecerForma(pts)?.forma).toBe('elipse');
  });
  it('reconhece retângulo', () => {
    const pts: number[][] = [];
    for (let x = 0; x <= 120; x += 6) pts.push([x, 0]);
    for (let y = 0; y <= 70; y += 6) pts.push([120, y]);
    for (let x = 120; x >= 0; x -= 6) pts.push([x, 70]);
    for (let y = 70; y >= 0; y -= 6) pts.push([0, y]);
    expect(reconhecerForma(pts)?.forma).toBe('retangulo');
  });
  it('rabisco não vira forma', () => {
    const pts = Array.from({ length: 40 }, (_, i) => [i * 4, (i % 4) * 18, .5]);
    expect(reconhecerForma(pts)).toBeNull();
  });
});

describe('anotações: traços, histórico e armazenamento', () => {
  const t: Traco = { id: 't', tipo: 'traco', estilo: 'caneta', cor: 'auto', espessura: 3.5, pontos: [[0, 0, .5], [100, 0, .5]] };
  it('borracha só pega o que está perto do traço', () => {
    expect(tracoAtingido(t, [50, 8], 10)).toBe(true);
    expect(tracoAtingido(t, [50, 30], 10)).toBe(false);
  });
  it('simplificar mantém as pontas e tira pontos repetidos', () => {
    const r = simplificar([[0, 0], [0.1, 0], [0.2, 0], [5, 0], [5, 0.1], [9, 0]]);
    expect(r[0]).toEqual([0, 0]); expect(r[r.length - 1]).toEqual([9, 0]); expect(r.length).toBeLessThan(6);
  });
  it('desfazer e refazer', () => {
    const a = { largura: 0, itens: [] }, b = { largura: 600, itens: [t] };
    let h = historico.registrar(historico.novo(a), b);
    h = historico.desfazer(h); expect(h.presente).toBe(a);
    h = historico.refazer(h); expect(h.presente).toBe(b);
    expect(historico.desfazer(historico.novo(a)).presente).toBe(a);
  });
  it('poda as folhas mais antigas', () => {
    expect(aPodar({ a: 1, b: 3, c: 2 }, 2)).toEqual(['a']);
  });
  it('ignora dados corrompidos', () => {
    expect(validarFolha(null).itens).toEqual([]);
    expect(validarFolha({ largura: 'x', itens: [{ tipo: 'traco', pontos: [] }, { tipo: 'texto', ini: 1, fim: 4 }] })).toEqual({ largura: 0, itens: [{ tipo: 'texto', ini: 1, fim: 4 }] });
  });
});
