import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Questao, Texto } from '../../shared/types.ts';
import { isSimulavel } from '../../shared/types.ts';
import { get, put, del } from './api.ts';
import { definirCurso, type DestinoCurso } from './backend.ts';

export interface Usuario { id: number; usuario: string; nome: string }
export interface Progresso { ultimo: Record<string, boolean>; favoritos: string[]; anotacoes: Record<string, string>; revisaoPendentes: number }

interface Ctx {
  usuario: Usuario | null | undefined;
  setUsuario: (u: Usuario | null) => void;
  /** Banco de um curso: só é baixado quando o curso é aberto (o catálogo não precisa dele). */
  carregarBanco: (d: DestinoCurso) => void;
  /** Curso cujo banco e progresso estão carregados. */
  bancoCurso: string | null;
  questoes: Questao[]; textos: Record<string, Texto>; porId: Map<string, Questao>; carregando: boolean; erroBanco: string | null;
  progresso: Progresso; recarregarProgresso: () => Promise<void>;
  registrarResultado: (id: string, correta: boolean) => void;
  alternarFavorito: (id: string) => Promise<void>;
  salvarAnotacao: (id: string, texto: string) => Promise<void>;
  toast: (msg: string, tipo?: 'ok' | 'erro') => void;
  toasts: { id: number; msg: string; tipo: string }[];
  tema: 'claro' | 'escuro' | 'auto'; setTema: (t: 'claro' | 'escuro' | 'auto') => void;
  leitura: number; setLeitura: (n: number) => void;
  simulaveis: number;
}

const C = createContext<Ctx>(null as any);
export const useApp = () => useContext(C);

const lerLocal = (k: string, padrao: string) => { try { return localStorage.getItem(k) ?? padrao; } catch { return padrao; } };
const gravarLocal = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* armazenamento indisponível */ } };

export function Provedor({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null | undefined>(undefined);
  const [questoes, setQuestoes] = useState<Questao[]>([]);
  const [textos, setTextos] = useState<Record<string, Texto>>({});
  const [carregando, setCarregando] = useState(false);
  const [bancoPedido, setBancoPedido] = useState<DestinoCurso | null>(null);
  const [bancoCurso, setBancoCurso] = useState<string | null>(null);
  const carregarBanco = useCallback((d: DestinoCurso) => { definirCurso(d); setBancoPedido(p => (p?.slug === d.slug ? p : d)); }, []);
  const [erroBanco, setErroBanco] = useState<string | null>(null);
  const [progresso, setProgresso] = useState<Progresso>({ ultimo: {}, favoritos: [], anotacoes: {}, revisaoPendentes: 0 });
  const [toasts, setToasts] = useState<{ id: number; msg: string; tipo: string }[]>([]);
  const [tema, setTemaSt] = useState<'claro' | 'escuro' | 'auto'>(() => lerLocal('tema', 'auto') as any);
  const [leitura, setLeituraSt] = useState(() => Number(lerLocal('leitura', '1')) || 1);
  const idToast = useRef(0);

  const toast = useCallback((msg: string, tipo: 'ok' | 'erro' = 'ok') => {
    const id = ++idToast.current;
    setToasts(t => [...t, { id, msg, tipo }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3800);
  }, []);

  // tema
  useEffect(() => {
    const aplicar = () => {
      const escuro = tema === 'escuro' || (tema === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.dataset.tema = escuro ? 'escuro' : 'claro';
    };
    aplicar();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', aplicar);
    return () => mq.removeEventListener('change', aplicar);
  }, [tema]);
  const setTema = (t: 'claro' | 'escuro' | 'auto') => { setTemaSt(t); gravarLocal('tema', t); };
  useEffect(() => { document.documentElement.style.setProperty('--leitura', String(leitura)); }, [leitura]);
  const setLeitura = (n: number) => { setLeituraSt(n); gravarLocal('leitura', String(n)); };

  // sessão
  useEffect(() => {
    get<{ usuario: Usuario }>('/api/auth/eu').then(r => setUsuario(r.usuario)).catch(() => setUsuario(null));
    const expirou = () => setUsuario(null);
    window.addEventListener('sessao-expirada', expirou);
    return () => window.removeEventListener('sessao-expirada', expirou);
  }, []);

  const recarregarProgresso = useCallback(async () => {
    const p = await get<Progresso>('/api/progresso');
    setProgresso(p);
  }, []);

  useEffect(() => {
    if (!usuario || !bancoPedido) return;
    let vivo = true;
    setCarregando(true); setErroBanco(null); setBancoCurso(null); setQuestoes([]); setTextos({});
    setProgresso({ ultimo: {}, favoritos: [], anotacoes: {}, revisaoPendentes: 0 });
    Promise.all([get<{ questoes: Questao[]; textos: Record<string, Texto> }>('/api/banco'), get<Progresso>('/api/progresso')])
      .then(([b, p]) => { if (!vivo) return; setQuestoes(b.questoes); setTextos(b.textos); setProgresso(p); setBancoCurso(bancoPedido.slug); })
      .catch(e => { if (vivo) setErroBanco(e.message); })
      .finally(() => { if (vivo) setCarregando(false); });
    return () => { vivo = false; };
  }, [usuario?.id, bancoPedido]);

  const porId = useMemo(() => new Map(questoes.map(q => [q.id, q])), [questoes]);
  const simulaveis = useMemo(() => questoes.filter(isSimulavel).length, [questoes]);

  const registrarResultado = (id: string, correta: boolean) => setProgresso(p => ({ ...p, ultimo: { ...p.ultimo, [id]: correta } }));
  const alternarFavorito = async (id: string) => {
    const eh = progresso.favoritos.includes(id);
    setProgresso(p => ({ ...p, favoritos: eh ? p.favoritos.filter(f => f !== id) : [id, ...p.favoritos] }));
    try { eh ? await del(`/api/favoritos/${id}`) : await put(`/api/favoritos/${id}`); toast(eh ? 'Removida dos favoritos' : 'Adicionada aos favoritos'); }
    catch (e: any) { toast(e.message, 'erro'); recarregarProgresso(); }
  };
  const salvarAnotacao = async (id: string, texto: string) => {
    await put(`/api/anotacoes/${id}`, { texto });
    setProgresso(p => { const a = { ...p.anotacoes }; if (texto.trim()) a[id] = texto; else delete a[id]; return { ...p, anotacoes: a }; });
  };

  return <C.Provider value={{ usuario, setUsuario, carregarBanco, bancoCurso, questoes, textos, porId, carregando, erroBanco, progresso, recarregarProgresso, registrarResultado, alternarFavorito, salvarAnotacao, toast, toasts, tema, setTema, leitura, setLeitura, simulaveis }}>{children}</C.Provider>;
}

export function estadoUsuario(p: Progresso) {
  return { ultimo: new Map(Object.entries(p.ultimo)), favoritos: new Set(p.favoritos) };
}
