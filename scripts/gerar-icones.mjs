import { chromium } from 'playwright-core';
// Gera os ícones PNG do app (tela inicial do celular) a partir de web/public/favicon.svg. Uso: node scripts/gerar-icones.mjs
import fs from 'node:fs';
const svg = fs.readFileSync('web/public/favicon.svg', 'utf8');
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage();
for (const [n, s, masc] of [['icone-180.png', 180], ['icone-192.png', 192], ['icone-512.png', 512], ['icone-512-mascara.png', 512, 1]]) {
  await p.setViewportSize({ width: s, height: s });
  const corpo = masc ? svg.replace('rx="15"', 'rx="0"').replace('<path', '<g transform="translate(6.4 6.4) scale(.8)"><path').replace('</svg>', '</g></svg>') : svg;
  await p.setContent(`<html><body style="margin:0;background:transparent">${corpo.replace('<svg ', `<svg width="${s}" height="${s}" `)}</body></html>`);
  await p.screenshot({ path: 'web/public/' + n, omitBackground: true });
}
await b.close();
