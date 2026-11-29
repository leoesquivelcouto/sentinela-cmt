import express, { type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { type DB, transacao } from './db.ts';
import type { Banco } from './data.ts';
import { carregarUsuario, conferirSenha, cookies, criarSessao, encerrarSessao, exigirLogin, hashSenha, limitador, protecaoCsrf, type ReqAuth } from './auth.ts';
import { corrigir, respostaValida } from '../shared/grading.ts';
import { gerarSimulado, MAX_QUESTOES } from '../shared/generator.ts';
import { calcularEstatisticas, proximaRevisao, recomendar, type RegistroResposta } from '../shared/stats.ts';
import { isSimulavel, type Resposta } from '../shared/types.ts';

export interface OpcoesApp { db: DB; banco: Banco; arquivosDir: string; webDir?: string; seguro?: boolean }

const MODOS = ['estudo_junto', 'estudo_selecao', 'estudo_imediato', 'prova'] as const;

const filtroSchema = z.object({
  origem: z.enum(['todas', 'real', 'inedita']).optional(),
  disciplinas: z.array(z.enum(['LP', 'MA'])).max(2).optional(),
  assuntos: z.array(z.string().max(80)).max(40).optional(),
  anos: z.array(z.number().int().min(2000).max(2100)).max(40).optional(),
  provas: z.array(z.string().max(10)).max(40).optional(),
  dificuldades: z.array(z.enum(['Fácil', 'Médio', 'Difícil'])).max(3).optional(),
  tipos: z.array(z.enum(['me', 'ce', 'red'])).max(3).optional(),
  situacao: z.array(z.enum(['nao_respondidas', 'respondidas', 'acertadas', 'erradas', 'favoritas'])).max(5).optional(),
  busca: z.string().max(120).optional(),
  incluirDependentes: z.boolean().optional(),
}).strict();

const cotaSchema = z.record(z.string().max(80), z.number().int().min(0).max(MAX_QUESTOES));
const configSchema = z.object({
  filtros: filtroSchema,
  total: z.number().int().min(1).max(MAX_QUESTOES),
  cotas: z.object({ disciplina: cotaSchema.optional(), assunto: cotaSchema.optional(), origem: cotaSchema.optional(), dificuldade: cotaSchema.optional() }).strict().optional(),
  manual: z.array(z.string().max(40)).max(MAX_QUESTOES).optional(),
  ordem: z.enum(['agrupada', 'aleatoria', 'prova']).optional(),
  seed: z.number().int().min(0).max(2 ** 31).optional(),
}).strict();

const respostaSchema = z.union([z.string().max(1), z.array(z.union([z.literal('C'), z.literal('E'), z.null()])).max(10), z.null()]);
const estadoSchema = z.object({
  respostas: z.record(z.string().max(40), respostaSchema),
  marcadas: z.array(z.string().max(40)).max(MAX_QUESTOES),
  reveladas: z.array(z.string().max(40)).max(MAX_QUESTOES).optional(),
  atual: z.number().int().min(0).max(MAX_QUESTOES),
  tempos: z.record(z.string().max(40), z.number().min(0).max(1e9)),
  decorridoMs: z.number().min(0).max(1e10),
  pausado: z.boolean().optional(),
}).strict();

type Handler = (req: ReqAuth, res: Response) => unknown;
const h = (fn: Handler) => (req: ReqAuth, res: Response, next: NextFunction) => {
  try { const r = fn(req, res); if (r instanceof Promise) r.catch(next); } catch (e) { next(e); }
};

function validar<T>(schema: z.ZodType<T>, dados: unknown, res: Response): T | undefined {
  const r = schema.safeParse(dados);
  if (!r.success) { res.status(400).json({ erro: 'Dados inválidos.', detalhes: r.error.issues.map(i => `${i.path.join('.')}: ${i.message}`) }); return; }
  return r.data;
}

export function criarApp(o: OpcoesApp) {
  const { db, banco } = o;
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; script-src 'self'; connect-src 'self'; frame-src 'self' blob:; object-src 'self'; frame-ancestors 'self'; base-uri 'self'");
    next();
  });
  app.use(cookies);
  app.use(express.json({ limit: '512kb' }));
  app.use('/api', protecaoCsrf);
  app.use(carregarUsuario(db));

  const tentativasLogin = limitador(10, 15 * 60 * 1000);
  const tentativasCadastro = limitador(10, 60 * 60 * 1000);

  // ------------------------------------------------------------------ autenticação
  const cadastroSchema = z.object({
    usuario: z.string().trim().min(3).max(32).regex(/^[a-zA-Z0-9._-]+$/, 'use letras, números, ponto, hífen ou sublinhado'),
    nome: z.string().trim().min(1).max(60),
    senha: z.string().min(8, 'a senha deve ter pelo menos 8 caracteres').max(200),
  });
  app.post('/api/auth/cadastro', h((req, res) => {
    if (!tentativasCadastro(req.ip ?? '')) return res.status(429).json({ erro: 'Muitas tentativas. Tente mais tarde.' });
    const d = validar(cadastroSchema, req.body, res); if (!d) return;
    const existe = db.prepare('SELECT 1 FROM usuarios WHERE usuario = ?').get(d.usuario);
    if (existe) return res.status(409).json({ erro: 'Esse nome de usuário já está em uso.' });
    const r = db.prepare('INSERT INTO usuarios (usuario, nome, senha_hash) VALUES (?, ?, ?)').run(d.usuario, d.nome, hashSenha(d.senha));
    criarSessao(db, Number(r.lastInsertRowid), res, !!o.seguro);
    res.status(201).json({ usuario: { id: Number(r.lastInsertRowid), usuario: d.usuario, nome: d.nome } });
  }));
  app.post('/api/auth/login', h((req, res) => {
    const d = validar(z.object({ usuario: z.string().trim().min(1).max(32), senha: z.string().min(1).max(200) }), req.body, res); if (!d) return;
    if (!tentativasLogin(`${req.ip}|${d.usuario.toLowerCase()}`)) return res.status(429).json({ erro: 'Muitas tentativas. Aguarde 15 minutos.' });
    const u = db.prepare('SELECT id, usuario, nome, senha_hash FROM usuarios WHERE usuario = ?').get(d.usuario) as any;
    if (!u || !conferirSenha(d.senha, u.senha_hash)) return res.status(401).json({ erro: 'Usuário ou senha incorretos.' });
    criarSessao(db, u.id, res, !!o.seguro);
    res.json({ usuario: { id: u.id, usuario: u.usuario, nome: u.nome } });
  }));
  app.post('/api/auth/sair', h((req, res) => { encerrarSessao(db, req, res); res.json({ ok: true }); }));
  app.get('/api/auth/eu', h((req, res) => {
    if (!req.usuario) return res.status(401).json({ erro: 'Não autenticado.' });
    res.json({ usuario: req.usuario });
  }));

  app.use('/api', exigirLogin);
  const uid = (req: ReqAuth) => req.usuario!.id;

  app.post('/api/auth/senha', h((req, res) => {
    const d = validar(z.object({ atual: z.string().max(200), nova: z.string().min(8).max(200) }), req.body, res); if (!d) return;
    const u = db.prepare('SELECT senha_hash FROM usuarios WHERE id = ?').get(uid(req)) as any;
    if (!conferirSenha(d.atual, u.senha_hash)) return res.status(400).json({ erro: 'Senha atual incorreta.' });
    db.prepare('UPDATE usuarios SET senha_hash = ? WHERE id = ?').run(hashSenha(d.nova), uid(req));
    res.json({ ok: true });
  }));
  app.post('/api/auth/excluir', h((req, res) => {
    const d = validar(z.object({ senha: z.string().max(200) }), req.body, res); if (!d) return;
    const u = db.prepare('SELECT senha_hash FROM usuarios WHERE id = ?').get(uid(req)) as any;
    if (!conferirSenha(d.senha, u.senha_hash)) return res.status(400).json({ erro: 'Senha incorreta.' });
    db.prepare('DELETE FROM usuarios WHERE id = ?').run(uid(req));
    res.clearCookie('cmt_sessao', { path: '/' });
    res.json({ ok: true });
  }));

  // ------------------------------------------------------------------ banco de questões
  app.get('/api/banco', (req, res) => {
    res.setHeader('ETag', banco.etag);
    res.setHeader('Cache-Control', 'private, no-cache');
    if (req.headers['if-none-match'] === banco.etag) return res.status(304).end();
    res.type('application/json').send(banco.json);
  });
  app.get('/api/auditoria', (_req, res) => res.json(banco.auditoria));

  // ------------------------------------------------------------------ progresso
  function registrosUsuario(id: number): RegistroResposta[] {
    return db.prepare('SELECT questao_id, correta, pontos, tempo_ms, criado_em, contexto, simulado_id FROM respostas WHERE usuario_id = ? ORDER BY criado_em, id').all(id) as any;
  }
  function atualizarRevisao(usuario: number, questao: string, correta: boolean) {
    const atual = db.prepare('SELECT caixa FROM revisao WHERE usuario_id = ? AND questao_id = ?').get(usuario, questao) as any;
    if (!atual && correta) return; // só entram no caderno de revisão questões erradas
    const { caixa, due } = proximaRevisao(atual?.caixa ?? null, correta);
    db.prepare(`INSERT INTO revisao (usuario_id, questao_id, caixa, proxima, atualizado_em) VALUES (?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      ON CONFLICT(usuario_id, questao_id) DO UPDATE SET caixa = excluded.caixa, proxima = excluded.proxima, atualizado_em = excluded.atualizado_em`).run(usuario, questao, caixa, due);
  }

  app.get('/api/progresso', h((req, res) => {
    const ult = db.prepare(`SELECT questao_id, correta FROM respostas r WHERE usuario_id = ? AND id = (SELECT MAX(id) FROM respostas r2 WHERE r2.usuario_id = r.usuario_id AND r2.questao_id = r.questao_id)`).all(uid(req)) as any[];
    const fav = db.prepare('SELECT questao_id FROM favoritos WHERE usuario_id = ? ORDER BY criado_em DESC').all(uid(req)) as any[];
    const notas = db.prepare('SELECT questao_id, texto FROM anotacoes WHERE usuario_id = ?').all(uid(req)) as any[];
    const pend = db.prepare('SELECT COUNT(*) n FROM revisao WHERE usuario_id = ? AND proxima IS NOT NULL AND proxima <= ?').get(uid(req), new Date().toISOString()) as any;
    res.json({
      ultimo: Object.fromEntries(ult.map(r => [r.questao_id, r.correta === 1])),
      favoritos: fav.map(f => f.questao_id),
      anotacoes: Object.fromEntries(notas.map(n => [n.questao_id, n.texto])),
      revisaoPendentes: pend.n,
    });
  }));

  app.post('/api/respostas', h((req, res) => {
    const d = validar(z.object({ questaoId: z.string().max(40), resposta: respostaSchema, tempoMs: z.number().int().min(0).max(3_600_000).nullable().optional(), contexto: z.enum(['pratica', 'revisao']) }), req.body, res); if (!d) return;
    const q = banco.porId.get(d.questaoId);
    if (!q) return res.status(404).json({ erro: 'Questão não encontrada.' });
    if (!isSimulavel(q)) return res.status(422).json({ erro: 'Esta questão não tem gabarito válido para correção.' });
    if (!respostaValida(q, d.resposta) || d.resposta === null) return res.status(400).json({ erro: 'Resposta em formato inválido para esta questão.' });
    const c = corrigir(q, d.resposta as Resposta);
    if (!c.respondida) return res.status(400).json({ erro: 'Responda a questão antes de enviar.' });
    transacao(db, () => {
      db.prepare('INSERT INTO respostas (usuario_id, questao_id, resposta, correta, pontos, tempo_ms, contexto) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(uid(req), q.id, JSON.stringify(d.resposta), c.correta ? 1 : 0, c.pontos, d.tempoMs ?? null, d.contexto);
      atualizarRevisao(uid(req), q.id, c.correta);
    });
    res.json({ correcao: c, gabarito: q.gabarito });
  }));

  app.get('/api/respostas/:questao', h((req, res) => {
    const rows = db.prepare('SELECT resposta, correta, pontos, tempo_ms, contexto, simulado_id, criado_em FROM respostas WHERE usuario_id = ? AND questao_id = ? ORDER BY criado_em DESC LIMIT 50').all(uid(req), String(req.params.questao)) as any[];
    res.json(rows.map(r => ({ ...r, resposta: JSON.parse(r.resposta) })));
  }));

  app.put('/api/favoritos/:questao', h((req, res) => {
    const id = String(req.params.questao);
    if (!banco.porId.has(id)) return res.status(404).json({ erro: 'Questão não encontrada.' });
    db.prepare('INSERT OR IGNORE INTO favoritos (usuario_id, questao_id) VALUES (?, ?)').run(uid(req), id);
    res.json({ ok: true });
  }));
  app.delete('/api/favoritos/:questao', h((req, res) => {
    db.prepare('DELETE FROM favoritos WHERE usuario_id = ? AND questao_id = ?').run(uid(req), String(req.params.questao));
    res.json({ ok: true });
  }));
  app.put('/api/anotacoes/:questao', h((req, res) => {
    const d = validar(z.object({ texto: z.string().max(4000) }), req.body, res); if (!d) return;
    const id = String(req.params.questao);
    if (!banco.porId.has(id)) return res.status(404).json({ erro: 'Questão não encontrada.' });
    if (!d.texto.trim()) db.prepare('DELETE FROM anotacoes WHERE usuario_id = ? AND questao_id = ?').run(uid(req), id);
    else db.prepare(`INSERT INTO anotacoes (usuario_id, questao_id, texto) VALUES (?, ?, ?) ON CONFLICT(usuario_id, questao_id) DO UPDATE SET texto = excluded.texto, atualizado_em = strftime('%Y-%m-%dT%H:%M:%fZ','now')`).run(uid(req), id, d.texto);
    res.json({ ok: true });
  }));

  app.get('/api/revisao', h((req, res) => {
    const rows = db.prepare('SELECT questao_id, caixa, proxima, atualizado_em FROM revisao WHERE usuario_id = ? ORDER BY proxima').all(uid(req)) as any[];
    const agora = new Date().toISOString();
    res.json({ itens: rows, pendentes: rows.filter(r => r.proxima && r.proxima <= agora).map(r => r.questao_id) });
  }));

  // ------------------------------------------------------------------ simulados
  function estadoUsuario(id: number) {
    const p = db.prepare(`SELECT questao_id, correta FROM respostas r WHERE usuario_id = ? AND id = (SELECT MAX(id) FROM respostas r2 WHERE r2.usuario_id = r.usuario_id AND r2.questao_id = r.questao_id)`).all(id) as any[];
    const f = db.prepare('SELECT questao_id FROM favoritos WHERE usuario_id = ?').all(id) as any[];
    return { ultimo: new Map(p.map(r => [r.questao_id as string, r.correta === 1])), favoritos: new Set(f.map(x => x.questao_id as string)) };
  }
  const novoSimuladoSchema = z.object({
    titulo: z.string().trim().min(1).max(80),
    config: configSchema,
    modo: z.enum(MODOS),
    cronometro: z.boolean(),
    limiteMin: z.number().int().min(1).max(600).nullable().optional(),
    permitirPausa: z.boolean().optional(),
  });
  function serializarSimulado(s: any, completo = false) {
    const base = {
      id: s.id, titulo: s.titulo, modo: s.modo, cronometro: !!s.cronometro, limiteMin: s.limite_min, status: s.status,
      pontos: s.pontos, acertos: s.acertos, total: s.total, tempoMs: s.tempo_ms, criadoEm: s.criado_em, finalizadoEm: s.finalizado_em,
      config: JSON.parse(s.config),
    };
    if (!completo) return base;
    return { ...base, questoes: JSON.parse(s.questoes), estado: JSON.parse(s.estado) };
  }
  app.post('/api/simulados/previa', h((req, res) => {
    const d = validar(configSchema, req.body, res); if (!d) return;
    res.json(gerarSimulado(banco.questoes, d, estadoUsuario(uid(req))));
  }));
  app.post('/api/simulados', h((req, res) => {
    const d = validar(novoSimuladoSchema, req.body, res); if (!d) return;
    const g = gerarSimulado(banco.questoes, d.config, estadoUsuario(uid(req)));
    if (!g.ok) return res.status(422).json(g);
    const cfg = { ...d.config, permitirPausa: d.permitirPausa ?? true };
    const r = db.prepare('INSERT INTO simulados (usuario_id, titulo, config, questoes, modo, cronometro, limite_min, total, estado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(uid(req), d.titulo, JSON.stringify(cfg), JSON.stringify(g.ids), d.modo, d.cronometro ? 1 : 0, d.limiteMin ?? null, g.ids.length,
        JSON.stringify({ respostas: {}, marcadas: [], reveladas: [], atual: 0, tempos: {}, decorridoMs: 0 }));
    const s = db.prepare('SELECT * FROM simulados WHERE id = ?').get(r.lastInsertRowid);
    res.status(201).json(serializarSimulado(s, true));
  }));
  app.get('/api/simulados', h((req, res) => {
    const rows = db.prepare('SELECT * FROM simulados WHERE usuario_id = ? ORDER BY criado_em DESC, id DESC LIMIT 200').all(uid(req));
    res.json(rows.map(s => serializarSimulado(s)));
  }));
  const meuSimulado = (req: ReqAuth) => db.prepare('SELECT * FROM simulados WHERE id = ? AND usuario_id = ?').get(Number(req.params.id), uid(req)) as any;
  app.get('/api/simulados/:id', h((req, res) => {
    const s = meuSimulado(req); if (!s) return res.status(404).json({ erro: 'Simulado não encontrado.' });
    const out: any = serializarSimulado(s, true);
    if (s.status === 'finalizado') {
      out.correcoes = Object.fromEntries((db.prepare('SELECT questao_id, correta, pontos FROM respostas WHERE simulado_id = ?').all(s.id) as any[]).map(r => [r.questao_id, { correta: r.correta === 1, pontos: r.pontos }]));
    }
    res.json(out);
  }));
  app.put('/api/simulados/:id/estado', h((req, res) => {
    const s = meuSimulado(req); if (!s) return res.status(404).json({ erro: 'Simulado não encontrado.' });
    if (s.status !== 'andamento') return res.status(409).json({ erro: 'Este simulado já foi finalizado.' });
    const d = validar(estadoSchema, req.body, res); if (!d) return;
    const ids = new Set(JSON.parse(s.questoes) as string[]);
    for (const k of Object.keys(d.respostas)) if (!ids.has(k)) return res.status(400).json({ erro: `Questão ${k} não pertence ao simulado.` });
    db.prepare(`UPDATE simulados SET estado = ?, tempo_ms = ?, atualizado_em = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`).run(JSON.stringify(d), Math.round(d.decorridoMs), s.id);
    res.json({ ok: true });
  }));
  app.post('/api/simulados/:id/finalizar', h((req, res) => {
    const s = meuSimulado(req); if (!s) return res.status(404).json({ erro: 'Simulado não encontrado.' });
    if (s.status === 'finalizado') return res.json(serializarSimulado(s));
    const ids = JSON.parse(s.questoes) as string[];
    const est = (req.body?.estado ? estadoSchema.safeParse(req.body.estado) : null);
    if (est && !est.success) return res.status(400).json({ erro: 'Estado inválido.' });
    const estado = est?.success ? est.data : JSON.parse(s.estado);
    let pontos = 0, acertos = 0;
    transacao(db, () => {
      const ins = db.prepare('INSERT INTO respostas (usuario_id, questao_id, resposta, correta, pontos, tempo_ms, contexto, simulado_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
      for (const id of ids) {
        const q = banco.porId.get(id); if (!q) continue;
        const r = (estado.respostas?.[id] ?? null) as Resposta;
        const valida = r !== null && respostaValida(q, r);
        const c = valida ? corrigir(q, r) : { respondida: false, correta: false, pontos: 0 };
        pontos += c.pontos; acertos += c.correta ? 1 : 0;
        // questões em branco contam como erro no simulado
        ins.run(uid(req), id, JSON.stringify(valida ? r : null), c.correta ? 1 : 0, c.pontos, Math.round(estado.tempos?.[id] ?? 0) || null, 'simulado', s.id);
        atualizarRevisao(uid(req), id, c.correta);
      }
      db.prepare(`UPDATE simulados SET status = 'finalizado', estado = ?, pontos = ?, acertos = ?, tempo_ms = ?, finalizado_em = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`)
        .run(JSON.stringify(estado), pontos, acertos, Math.round(estado.decorridoMs ?? s.tempo_ms), s.id);
    });
    res.json(serializarSimulado(db.prepare('SELECT * FROM simulados WHERE id = ?').get(s.id)));
  }));
  app.post('/api/simulados/:id/refazer', h((req, res) => {
    const s = meuSimulado(req); if (!s) return res.status(404).json({ erro: 'Simulado não encontrado.' });
    const titulo = s.titulo.replace(/ \(tentativa \d+\)$/, '');
    const n = (db.prepare('SELECT COUNT(*) n FROM simulados WHERE usuario_id = ? AND questoes = ?').get(uid(req), s.questoes) as any).n + 1;
    const r = db.prepare('INSERT INTO simulados (usuario_id, titulo, config, questoes, modo, cronometro, limite_min, total, estado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(uid(req), `${titulo} (tentativa ${n})`, s.config, s.questoes, s.modo, s.cronometro, s.limite_min, s.total,
        JSON.stringify({ respostas: {}, marcadas: [], reveladas: [], atual: 0, tempos: {}, decorridoMs: 0 }));
    res.status(201).json(serializarSimulado(db.prepare('SELECT * FROM simulados WHERE id = ?').get(r.lastInsertRowid), true));
  }));
  app.delete('/api/simulados/:id', h((req, res) => {
    const s = meuSimulado(req); if (!s) return res.status(404).json({ erro: 'Simulado não encontrado.' });
    db.prepare('DELETE FROM simulados WHERE id = ?').run(s.id);
    res.json({ ok: true });
  }));

  // ------------------------------------------------------------------ estatísticas
  app.get('/api/estatisticas', h((req, res) => {
    const regs = registrosUsuario(uid(req));
    const est = calcularEstatisticas(regs, banco.questoes);
    const pend = (db.prepare('SELECT COUNT(*) n FROM revisao WHERE usuario_id = ? AND proxima IS NOT NULL AND proxima <= ?').get(uid(req), new Date().toISOString()) as any).n;
    const sims = (db.prepare(`SELECT id, titulo, questoes, pontos, acertos, total, tempo_ms, finalizado_em FROM simulados WHERE usuario_id = ? AND status = 'finalizado' ORDER BY finalizado_em`).all(uid(req)) as any[])
      .map(s => ({ id: s.id, titulo: s.titulo, pct: s.total ? s.pontos / s.total : 0, acertos: s.acertos, total: s.total, tempoMs: s.tempo_ms, finalizadoEm: s.finalizado_em, chave: s.questoes }));
    // comparação entre tentativas do mesmo conjunto de questões
    const grupos = new Map<string, typeof sims>();
    for (const s of sims) { if (!grupos.has(s.chave)) grupos.set(s.chave, []); grupos.get(s.chave)!.push(s); }
    const comparacoes = [...grupos.values()].filter(g => g.length > 1).map(g => ({ titulo: g[0].titulo.replace(/ \(tentativa \d+\)$/, ''), tentativas: g.map(s => ({ id: s.id, pct: s.pct, finalizadoEm: s.finalizadoEm })) }));
    const simsOut = sims.map(({ chave, ...s }) => s);
    const ordenados = [...simsOut].sort((a, b) => b.pct - a.pct);
    res.json({
      ...est, revisaoPendentes: pend,
      recomendacoes: recomendar(est, banco.questoes, pend),
      simulados: simsOut, melhores: ordenados.slice(0, 3), piores: ordenados.slice(-3).reverse(), comparacoes,
    });
  }));
  app.get('/api/atividade', h((req, res) => {
    const resp = db.prepare(`SELECT substr(criado_em,1,10) dia, contexto, COUNT(*) n, SUM(pontos) p FROM respostas WHERE usuario_id = ? GROUP BY dia, contexto ORDER BY dia DESC LIMIT 60`).all(uid(req));
    const sims = db.prepare(`SELECT id, titulo, status, pontos, total, criado_em, finalizado_em FROM simulados WHERE usuario_id = ? ORDER BY COALESCE(finalizado_em, atualizado_em) DESC LIMIT 20`).all(uid(req));
    res.json({ respostas: resp, simulados: sims });
  }));
  app.get('/api/exportar', h((req, res) => {
    const rows = db.prepare('SELECT r.criado_em, r.questao_id, r.contexto, r.simulado_id, r.resposta, r.correta, r.pontos, r.tempo_ms FROM respostas r WHERE usuario_id = ? ORDER BY criado_em').all(uid(req)) as any[];
    const enriquecido = rows.map(r => { const q = banco.porId.get(r.questao_id); return { ...r, origem: q?.origem, disciplina: q?.disciplina, assunto: q?.assunto, prova: q?.prova, gabarito: q ? JSON.stringify(q.gabarito) : '' }; });
    if (req.query.formato === 'json') { res.setHeader('Content-Disposition', 'attachment; filename="historico.json"'); return res.json(enriquecido); }
    const cols = ['criado_em', 'questao_id', 'origem', 'disciplina', 'assunto', 'prova', 'contexto', 'simulado_id', 'resposta', 'gabarito', 'correta', 'pontos', 'tempo_ms'];
    const esc = (v: unknown) => { const s = v == null ? '' : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const csv = '﻿' + [cols.join(';'), ...enriquecido.map(r => cols.map(c => esc((r as any)[c])).join(';'))].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="historico.csv"');
    res.send(csv);
  }));

  // ------------------------------------------------------------------ itens salvos e preferências
  app.get('/api/salvos', h((req, res) => {
    const rows = db.prepare('SELECT id, nome, tipo, dados, criado_em FROM filtros_salvos WHERE usuario_id = ? ORDER BY criado_em DESC').all(uid(req)) as any[];
    res.json(rows.map(r => ({ ...r, dados: JSON.parse(r.dados) })));
  }));
  app.post('/api/salvos', h((req, res) => {
    const d = validar(z.object({ nome: z.string().trim().min(1).max(60), tipo: z.enum(['filtro', 'modelo']), dados: z.record(z.string(), z.unknown()) }), req.body, res); if (!d) return;
    if (d.tipo === 'filtro' && !filtroSchema.safeParse(d.dados).success) return res.status(400).json({ erro: 'Filtro inválido.' });
    if (d.tipo === 'modelo' && !novoSimuladoSchema.omit({ titulo: true }).safeParse(d.dados).success) return res.status(400).json({ erro: 'Modelo inválido.' });
    const n = (db.prepare('SELECT COUNT(*) n FROM filtros_salvos WHERE usuario_id = ?').get(uid(req)) as any).n;
    if (n >= 100) return res.status(400).json({ erro: 'Limite de 100 itens salvos.' });
    const r = db.prepare('INSERT INTO filtros_salvos (usuario_id, nome, tipo, dados) VALUES (?, ?, ?, ?)').run(uid(req), d.nome, d.tipo, JSON.stringify(d.dados));
    res.status(201).json({ id: Number(r.lastInsertRowid) });
  }));
  app.delete('/api/salvos/:id', h((req, res) => {
    db.prepare('DELETE FROM filtros_salvos WHERE id = ? AND usuario_id = ?').run(Number(req.params.id), uid(req));
    res.json({ ok: true });
  }));
  const prefSchema = z.object({ metaDiaria: z.number().int().min(0).max(500), metaSemanalSimulados: z.number().int().min(0).max(50) }).strict();
  app.get('/api/preferencias', h((req, res) => {
    const r = db.prepare('SELECT dados FROM preferencias WHERE usuario_id = ?').get(uid(req)) as any;
    res.json(r ? JSON.parse(r.dados) : { metaDiaria: 20, metaSemanalSimulados: 1 });
  }));
  app.put('/api/preferencias', h((req, res) => {
    const d = validar(prefSchema, req.body, res); if (!d) return;
    db.prepare('INSERT INTO preferencias (usuario_id, dados) VALUES (?, ?) ON CONFLICT(usuario_id) DO UPDATE SET dados = excluded.dados').run(uid(req), JSON.stringify(d));
    res.json(d);
  }));

  // ------------------------------------------------------------------ biblioteca
  const manifestoPath = path.join(o.arquivosDir, 'biblioteca.json');
  app.get('/api/biblioteca', (_req, res) => {
    if (!fs.existsSync(manifestoPath)) return res.json({ arquivos: [] });
    res.type('application/json').send(fs.readFileSync(manifestoPath, 'utf8'));
  });
  app.use('/arquivos', (req: ReqAuth, res, next) => (req.usuario ? next() : res.status(401).send('Faça login para baixar arquivos.')),
    express.static(o.arquivosDir, { index: false, dotfiles: 'deny', fallthrough: false, setHeaders: (res, p) => {
      if (/\.pdf$/i.test(p)) res.setHeader('Content-Disposition', 'inline');
    } }));

  app.use('/api', (_req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

  // ------------------------------------------------------------------ aplicação web
  if (o.webDir && fs.existsSync(o.webDir)) {
    app.use(express.static(o.webDir, { index: false, maxAge: '7d', setHeaders: (res, p) => { if (p.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); } }));
    app.get(/^\/(?!api|arquivos).*/, (_req, res) => res.sendFile(path.join(o.webDir!, 'index.html')));
  }

  app.use((err: any, _req: ReqAuth, res: Response, _next: NextFunction) => {
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' });
    if (err?.type === 'entity.too.large') return res.status(413).json({ erro: 'Requisição grande demais.' });
    if (err?.status === 404) return res.status(404).json({ erro: 'Arquivo não encontrado.' });
    console.error(err);
    res.status(500).json({ erro: 'Erro interno. Tente novamente.' });
  });
  return app;
}
