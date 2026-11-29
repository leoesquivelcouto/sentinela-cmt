import type { Correcao, Questao, Resposta } from './types.ts';

/** Corrige uma resposta. Questões sem gabarito válido nunca contam como certas nem erradas. */
export function corrigir(q: Questao, r: Resposta): Correcao {
  if (q.tipo === 'me') {
    const respondida = typeof r === 'string' && r.length === 1;
    if (!respondida || typeof q.gabarito !== 'string') return { respondida, correta: false, pontos: 0 };
    const correta = r === q.gabarito;
    return { respondida, correta, pontos: correta ? 1 : 0 };
  }
  if (q.tipo === 'ce') {
    const gab = Array.isArray(q.gabarito) ? q.gabarito : [];
    const resp = Array.isArray(r) ? r : [];
    const itens = gab.map((g, i) => (resp[i] === 'C' || resp[i] === 'E' ? resp[i] === g : null));
    const respondidos = itens.filter(x => x !== null).length;
    const certos = itens.filter(x => x === true).length;
    const respondida = respondidos > 0;
    return {
      respondida,
      correta: gab.length > 0 && certos === gab.length,
      pontos: gab.length ? certos / gab.length : 0,
      itens,
    };
  }
  return { respondida: false, correta: false, pontos: 0 };
}

/** Indica se a resposta está completa (todas as partes respondidas). */
export function respostaCompleta(q: Questao, r: Resposta): boolean {
  if (q.tipo === 'me') return typeof r === 'string' && r.length === 1;
  if (q.tipo === 'ce') return Array.isArray(r) && r.length === q.itens.length && r.every(x => x === 'C' || x === 'E');
  return false;
}

/** Valida o formato de uma resposta recebida pela API. */
export function respostaValida(q: Questao, r: unknown): r is Resposta {
  if (r === null) return true;
  if (q.tipo === 'me') return typeof r === 'string' && q.alternativas.some(a => a.letra === r);
  if (q.tipo === 'ce') return Array.isArray(r) && r.length === q.itens.length && r.every(x => x === null || x === 'C' || x === 'E');
  return false;
}

export function gabaritoTexto(q: Questao): string {
  if (q.status === 'anulada') return 'Anulada';
  if (q.gabarito == null) return '—';
  if (Array.isArray(q.gabarito)) return q.gabarito.map((g, i) => `${q.itens[i]?.rotulo ?? i + 1}-${g}`).join('  ');
  return q.gabarito;
}
