// Geração de PDF no Node (scripts e testes) com a mesma definição usada no navegador.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { Questao, Texto } from '../shared/types.ts';

const require = createRequire(import.meta.url);
const PdfPrinter = require('pdfmake');
const vfs = require('pdfmake/build/vfs_fonts.js');
const fontes = vfs.pdfMake?.vfs ?? vfs;
const b = (n: string) => Buffer.from(fontes[n], 'base64');
const raizPkg = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const dv = (n: string) => fs.readFileSync(path.join(raizPkg, 'web/public/fonts', n));
const printer = new PdfPrinter({
  Roboto: { normal: b('Roboto-Regular.ttf'), bold: b('Roboto-Medium.ttf'), italics: b('Roboto-Italic.ttf'), bolditalics: b('Roboto-MediumItalic.ttf') },
  Simbolos: { normal: dv('DejaVuSans.ttf'), bold: dv('DejaVuSans-Bold.ttf'), italics: dv('DejaVuSans.ttf'), bolditalics: dv('DejaVuSans-Bold.ttf') },
});

export function gerarPdf(def: unknown): Promise<Buffer> {
  return new Promise((ok, falha) => {
    const doc = printer.createPdfKitDocument(def);
    const partes: Buffer[] = [];
    doc.on('data', (c: Buffer) => partes.push(c));
    doc.on('end', () => ok(Buffer.concat(partes)));
    doc.on('error', falha);
    doc.end();
  });
}

export function carregarDados(raiz: string) {
  const questoes = JSON.parse(fs.readFileSync(path.join(raiz, 'web/public/data/questoes.json'), 'utf8')) as Questao[];
  const textos = JSON.parse(fs.readFileSync(path.join(raiz, 'web/public/data/textos.json'), 'utf8')) as Record<string, Texto>;
  return { questoes, textos };
}

/** Converte as figuras usadas em data URLs (pdfmake exige imagens embutidas). */
export function imagensDe(raiz: string, questoes: Questao[], textos: Record<string, Texto>) {
  const out: Record<string, string> = {};
  const add = (src: string) => {
    if (out[src]) return;
    const p = path.join(raiz, 'web/public', src);
    const mime = src.endsWith('.png') ? 'image/png' : 'image/jpeg';
    out[src] = `data:${mime};base64,${fs.readFileSync(p).toString('base64')}`;
  };
  for (const q of questoes) { q.figuras.forEach(f => add(f.src)); q.textos.forEach(t => textos[t]?.figuras.forEach(f => add(f.src))); }
  return out;
}
