import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY,
  usuario TEXT NOT NULL UNIQUE COLLATE NOCASE,
  nome TEXT NOT NULL,
  senha_hash TEXT NOT NULL,
  criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS sessoes (
  token_hash TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  expira_em TEXT NOT NULL,
  criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_sessoes_usuario ON sessoes(usuario_id);
CREATE TABLE IF NOT EXISTS simulados (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  config TEXT NOT NULL,
  questoes TEXT NOT NULL,
  modo TEXT NOT NULL,
  cronometro INTEGER NOT NULL DEFAULT 0,
  limite_min INTEGER,
  status TEXT NOT NULL DEFAULT 'andamento',
  estado TEXT NOT NULL DEFAULT '{}',
  pontos REAL,
  acertos INTEGER,
  total INTEGER NOT NULL,
  tempo_ms INTEGER NOT NULL DEFAULT 0,
  criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  atualizado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  finalizado_em TEXT
);
CREATE INDEX IF NOT EXISTS idx_simulados_usuario ON simulados(usuario_id, criado_em);
CREATE TABLE IF NOT EXISTS respostas (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  questao_id TEXT NOT NULL,
  resposta TEXT NOT NULL,
  correta INTEGER NOT NULL,
  pontos REAL NOT NULL,
  tempo_ms INTEGER,
  contexto TEXT NOT NULL,
  simulado_id INTEGER REFERENCES simulados(id) ON DELETE CASCADE,
  criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (simulado_id, questao_id)
);
CREATE INDEX IF NOT EXISTS idx_respostas_usuario ON respostas(usuario_id, criado_em);
CREATE INDEX IF NOT EXISTS idx_respostas_questao ON respostas(usuario_id, questao_id);
CREATE TABLE IF NOT EXISTS favoritos (
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  questao_id TEXT NOT NULL,
  criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (usuario_id, questao_id)
);
CREATE TABLE IF NOT EXISTS anotacoes (
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  questao_id TEXT NOT NULL,
  texto TEXT NOT NULL,
  atualizado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (usuario_id, questao_id)
);
CREATE TABLE IF NOT EXISTS revisao (
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  questao_id TEXT NOT NULL,
  caixa INTEGER NOT NULL,
  proxima TEXT,
  atualizado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (usuario_id, questao_id)
);
CREATE TABLE IF NOT EXISTS filtros_salvos (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL,
  dados TEXT NOT NULL,
  criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS preferencias (
  usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  dados TEXT NOT NULL
);
`;

export type DB = DatabaseSync;

export function abrirBanco(arquivo: string): DB {
  if (arquivo !== ':memory:') fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  const db = new DatabaseSync(arquivo);
  db.exec(SCHEMA);
  return db;
}

/** Executa uma função dentro de uma transação. */
export function transacao<T>(db: DB, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}
