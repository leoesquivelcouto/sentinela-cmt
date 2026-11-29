import type { FiltroQuestoes } from '../../shared/filters.ts';

export function codificarFiltro(f: FiltroQuestoes): string {
  const limpo = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length) && v !== 'todas'));
  return btoa(unescape(encodeURIComponent(JSON.stringify(limpo)))).replace(/=+$/, '');
}
export function decodificarFiltro(s: string | null): FiltroQuestoes {
  if (!s) return {};
  try { return JSON.parse(decodeURIComponent(escape(atob(s)))); } catch { return {}; }
}
export const hojeLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export const NOME_MODO: Record<string, string> = {
  prova: 'Modo prova', estudo_junto: 'Estudo · gabarito visível', estudo_selecao: 'Estudo · ver resposta ao pedir', estudo_imediato: 'Estudo · correção imediata',
};
