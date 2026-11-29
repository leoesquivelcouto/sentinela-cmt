// GitHub Pages: rotas como /questoes/ID não existem como arquivo; o 404.html devolve o app, que resolve a rota no navegador.
import fs from 'node:fs';
import path from 'node:path';
const dist = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../web/dist');
fs.copyFileSync(path.join(dist, 'index.html'), path.join(dist, '404.html'));
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log('404.html e .nojekyll criados');
