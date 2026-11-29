import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { DB } from './db.ts';

const SESSAO_DIAS = 30;
const COOKIE = 'cmt_sessao';

export function hashSenha(senha: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(senha, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export function conferirSenha(senha: string, armazenado: string): boolean {
  const [alg, s, h] = armazenado.split('$');
  if (alg !== 'scrypt' || !s || !h) return false;
  const esperado = Buffer.from(h, 'base64');
  const calc = crypto.scryptSync(senha, Buffer.from(s, 'base64'), esperado.length, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(esperado, calc);
}

const sha = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

export function criarSessao(db: DB, usuarioId: number, res: Response, seguro: boolean) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expira = new Date(Date.now() + SESSAO_DIAS * 86400000);
  db.prepare('INSERT INTO sessoes (token_hash, usuario_id, expira_em) VALUES (?, ?, ?)').run(sha(token), usuarioId, expira.toISOString());
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: seguro, expires: expira, path: '/' });
}

export function encerrarSessao(db: DB, req: Request, res: Response) {
  const t = req.cookies?.[COOKIE];
  if (t) db.prepare('DELETE FROM sessoes WHERE token_hash = ?').run(sha(t));
  res.clearCookie(COOKIE, { path: '/' });
}

export interface ReqAuth extends Request { usuario?: { id: number; usuario: string; nome: string } }

export function carregarUsuario(db: DB) {
  return (req: ReqAuth, _res: Response, next: NextFunction) => {
    const t = req.cookies?.[COOKIE];
    if (t) {
      const row = db.prepare(`SELECT u.id, u.usuario, u.nome, s.expira_em FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id WHERE s.token_hash = ?`).get(sha(t)) as any;
      if (row && row.expira_em > new Date().toISOString()) req.usuario = { id: row.id, usuario: row.usuario, nome: row.nome };
    }
    next();
  };
}

export function exigirLogin(req: ReqAuth, res: Response, next: NextFunction) {
  if (!req.usuario) return res.status(401).json({ erro: 'Faça login para continuar.' });
  next();
}

/** Leitura mínima de cookies, sem dependências. */
export function cookies(req: Request, _res: Response, next: NextFunction) {
  const out: Record<string, string> = {};
  for (const par of (req.headers.cookie ?? '').split(';')) {
    const i = par.indexOf('='); if (i < 0) continue;
    try { out[par.slice(0, i).trim()] = decodeURIComponent(par.slice(i + 1).trim()); } catch { /* ignora */ }
  }
  (req as any).cookies = out;
  next();
}

/** Proteção CSRF: mutações só com JSON e com origem igual ao host. */
export function protecaoCsrf(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origem = req.headers.origin;
  if (origem) {
    try { if (new URL(origem).host !== req.headers.host) return res.status(403).json({ erro: 'Origem não permitida.' }); }
    catch { return res.status(403).json({ erro: 'Origem inválida.' }); }
  }
  if (req.headers['content-length'] && req.headers['content-length'] !== '0' && !req.is('application/json')) {
    return res.status(415).json({ erro: 'Envie os dados em JSON.' });
  }
  next();
}

/** Limitador simples de tentativas por IP + usuário (memória do processo). */
export function limitador(max: number, janelaMs: number) {
  const mapa = new Map<string, { n: number; ate: number }>();
  return (chave: string) => {
    const agora = Date.now();
    const e = mapa.get(chave);
    if (!e || e.ate < agora) { mapa.set(chave, { n: 1, ate: agora + janelaMs }); return true; }
    e.n++;
    return e.n <= max;
  };
}
