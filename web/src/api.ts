import { chamar, ErroApi } from './backend.ts';

export { ErroApi };

/** Mesma interface da antiga API REST; agora atendida pelo Firebase (ver backend.ts). */
export async function api<T = any>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  return chamar(metodo, caminho, corpo) as Promise<T>;
}

export const get = <T = any>(u: string) => api<T>('GET', u);
export const post = <T = any>(u: string, c: unknown = {}) => api<T>('POST', u, c);
export const put = <T = any>(u: string, c: unknown = {}) => api<T>('PUT', u, c);
export const del = <T = any>(u: string) => api<T>('DELETE', u);
