import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/fraunces/full-italic.css';
import '@fontsource-variable/plus-jakarta-sans';
import './styles.css';
import './plataforma/plataforma.css';
import { Provedor, useApp } from './store.tsx';
import { Abertura, Carregando, Toasts } from './components/ui.tsx';
import Entrar from './plataforma/Entrar.tsx';
import { PlataformaLayout } from './plataforma/PlataformaLayout.tsx';
import { CURSOS, caminhoCurso, disponivel } from './plataforma/cursos.ts';

const Catalogo = lazy(() => import('./plataforma/Catalogo.tsx'));
const CursoPagina = lazy(() => import('./plataforma/CursoPagina.tsx'));
const Conta = lazy(() => import('./plataforma/Conta.tsx'));
// cada curso com conteúdo é um módulo carregado sob demanda
const MODULOS = Object.fromEntries(CURSOS.filter(disponivel).map(c => [c.slug, lazy(c.modulo!)]));

/** Endereços da primeira versão (curso do CMT na raiz) continuam funcionando. */
const LEGADO_CMT = ['questoes', 'favoritas', 'simulados', 'revisao', 'desempenho', 'biblioteca', 'configuracoes'];
function RedirecionarLegado() {
  const { pathname, search } = useLocation();
  return <Navigate to={`${caminhoCurso('cmt-6ano')}${pathname}${search}`} replace />;
}

function Rotas() {
  const { usuario, toasts } = useApp();
  if (usuario === undefined) return <Abertura />;
  if (!usuario) return <><Entrar /><Toasts itens={toasts} /></>;
  return (
    <>
      <Suspense fallback={<Abertura />}>
        <Routes>
          {Object.entries(MODULOS).map(([slug, Modulo]) => <Route key={slug} path={`${caminhoCurso(slug)}/*`} element={<Modulo />} />)}
          <Route element={<PlataformaLayout />}>
            <Route index element={<Suspense fallback={<Carregando />}><Catalogo /></Suspense>} />
            <Route path="/cursos" element={<Navigate to="/" replace />} />
            <Route path="/cursos/:slug" element={<Suspense fallback={<Carregando />}><CursoPagina /></Suspense>} />
            <Route path="/conta" element={<Suspense fallback={<Carregando />}><Conta /></Suspense>} />
          </Route>
          {LEGADO_CMT.map(p => <Route key={p} path={`/${p}/*`} element={<RedirecionarLegado />} />)}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Toasts itens={toasts} />
    </>
  );
}

createRoot(document.getElementById('raiz')!).render(
  <React.StrictMode><BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}><Provedor><Rotas /></Provedor></BrowserRouter></React.StrictMode>,
);
