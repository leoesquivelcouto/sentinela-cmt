import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirBanco } from './db.ts';
import { carregarBanco } from './data.ts';
import { criarApp } from './app.ts';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const porta = Number(process.env.PORT ?? 3210);
const dbFile = process.env.DB_FILE ?? path.join(raiz, 'dados', 'plataforma.sqlite');

const banco = carregarBanco(path.join(raiz, 'server', 'data'));
const db = abrirBanco(dbFile);
const app = criarApp({
  db, banco,
  arquivosDir: path.join(raiz, 'server', 'arquivos'),
  webDir: path.join(raiz, 'web', 'dist'),
  seguro: process.env.COOKIE_SEGURO === '1',
});
app.listen(porta, process.env.HOST ?? '127.0.0.1', () => {
  console.log(`Plataforma CMT em http://localhost:${porta}  (${banco.questoes.length} questões, banco: ${dbFile})`);
});
