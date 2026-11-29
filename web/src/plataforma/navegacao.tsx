// Navegação "com escopo de curso".
//
// Cada curso vive sob /cursos/<slug>. As páginas de um curso usam caminhos absolutos
// do ponto de vista do próprio curso ("/questoes", "/simulados/novo"…); estes
// componentes acrescentam a base do curso automaticamente. Assim um curso pode ser
// escrito como se fosse um aplicativo independente e montado em qualquer endereço,
// sem conhecer a estrutura da plataforma.
import { createContext, useCallback, useContext, type ReactNode } from 'react';
import {
  Link as RRLink, NavLink as RRNavLink, Navigate as RRNavigate, useLocation, useNavigate as useRRNavigate,
  type LinkProps, type NavLinkProps, type NavigateOptions, type NavigateProps, type To,
} from 'react-router-dom';

const BaseCtx = createContext('');

/** Define a base de endereço (ex.: "/cursos/cmt-6ano") para tudo o que estiver dentro. */
export function BaseCurso({ base, children }: { base: string; children: ReactNode }) {
  return <BaseCtx.Provider value={base.replace(/\/$/, '')}>{children}</BaseCtx.Provider>;
}

export const useBaseCurso = () => useContext(BaseCtx);

export function prefixar(base: string, to: To): To {
  if (!base) return to;
  if (typeof to === 'string') return to.startsWith('/') && !to.startsWith('//') ? (to === '/' ? base : base + to) : to;
  return to.pathname?.startsWith('/') ? { ...to, pathname: to.pathname === '/' ? base : base + to.pathname } : to;
}

/** Caminho atual relativo à base do curso ("/cursos/cmt-6ano/questoes" → "/questoes"). */
export function useCaminhoCurso() {
  const base = useBaseCurso();
  const { pathname } = useLocation();
  return base && pathname.startsWith(base) ? pathname.slice(base.length) || '/' : pathname;
}

export function Link({ to, ...p }: LinkProps) {
  return <RRLink to={prefixar(useBaseCurso(), to)} {...p} />;
}

export function NavLink({ to, ...p }: NavLinkProps) {
  return <RRNavLink to={prefixar(useBaseCurso(), to)} {...p} />;
}

export function Navigate({ to, ...p }: NavigateProps) {
  return <RRNavigate to={prefixar(useBaseCurso(), to)} {...p} />;
}

export function useNavigate() {
  const base = useBaseCurso();
  const nav = useRRNavigate();
  return useCallback((to: To | number, opts?: NavigateOptions) => (typeof to === 'number' ? nav(to) : nav(prefixar(base, to), opts)), [base, nav]) as {
    (to: To, opts?: NavigateOptions): void; (delta: number): void;
  };
}

/** Link para fora do curso (catálogo, conta): nunca recebe a base do curso. */
export const LinkPlataforma = RRLink;
export const useNavigatePlataforma = useRRNavigate;
