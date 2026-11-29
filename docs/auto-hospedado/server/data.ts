import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Questao, Texto } from '../shared/types.ts';
import { isSimulavel } from '../shared/types.ts';

export interface Banco {
  questoes: Questao[];
  porId: Map<string, Questao>;
  textos: Record<string, Texto>;
  auditoria: unknown[];
  etag: string;
  json: string;
}

/** Carrega o banco e verifica a integridade antes de servir qualquer requisição. */
export function carregarBanco(dir: string): Banco {
  const questoes = JSON.parse(fs.readFileSync(path.join(dir, 'questoes.json'), 'utf8')) as Questao[];
  const textos = JSON.parse(fs.readFileSync(path.join(dir, 'textos.json'), 'utf8')) as Record<string, Texto>;
  const auditoria = JSON.parse(fs.readFileSync(path.join(dir, 'auditoria_estrutural.json'), 'utf8'));
  const porId = new Map<string, Questao>();
  const problemas: string[] = [];
  for (const q of questoes) {
    if (porId.has(q.id)) problemas.push(`id duplicado ${q.id}`);
    porId.set(q.id, q);
    for (const t of q.textos) if (!textos[t]) problemas.push(`${q.id}: texto ${t} ausente`);
    if (isSimulavel(q)) {
      if (q.tipo === 'me' && !q.alternativas.some(a => a.letra === q.gabarito)) problemas.push(`${q.id}: gabarito sem alternativa`);
      if (q.tipo === 'ce' && (!Array.isArray(q.gabarito) || q.gabarito.length !== q.itens.length)) problemas.push(`${q.id}: itens x gabarito`);
    }
    if (q.baseId && !questoes.some(o => o.id === q.baseId)) problemas.push(`${q.id}: base ${q.baseId} ausente`);
  }
  if (problemas.length) throw new Error('Banco de questões inconsistente:\n' + problemas.join('\n'));
  const json = JSON.stringify({ questoes, textos });
  const etag = '"' + crypto.createHash('sha1').update(json).digest('hex').slice(0, 20) + '"';
  return { questoes, porId, textos, auditoria, etag, json };
}
