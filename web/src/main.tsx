import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/fraunces/full-italic.css';
import '@fontsource-variable/plus-jakarta-sans';
import './styles.css';
import { Provedor, useApp } from './store.tsx';
import { Layout } from './components/Layout.tsx';
import { Abertura, Carregando, Toasts, Vazio } from './components/ui.tsx';
import { AlertTriangle } from 'lucide-react';
import Entrar from './pages/Entrar.tsx';

const Painel = lazy(() => import('./pages/Painel.tsx'));
const Questoes = lazy(() => import('./pages/Questoes.tsx'));
const QuestaoPagina = lazy(() => import('./pages/QuestaoPagina.tsx'));
const Simulados = lazy(() => import('./pages/Simulados.tsx'));
const NovoSimulado = lazy(() => import('./pages/NovoSimulado.tsx'));
const Resolver = lazy(() => import('./pages/Resolver.tsx'));
const Biblioteca = lazy(() => import('./pages/Biblioteca.tsx'));
const Desempenho = lazy(() => import('./pages/Desempenho.tsx'));
const Revisao = lazy(() => import('./pages/Revisao.tsx'));
const Configuracoes = lazy(() => import('./pages/Configuracoes.tsx'));

function Rotas() {
  const { usuario, carregando, erroBanco, questoes, toasts } = useApp();
  if (usuario === undefined) return <Abertura />;
  if (!usuario) return <><Entrar /><Toasts itens={toasts} /></>;
  return (
    <Layout>
      {erroBanco ? <Vazio icone={<AlertTriangle />} titulo="Não foi possível carregar o banco de questões">{erroBanco}<div style={{ marginTop: 12 }}><button className="btn btn-primario" onClick={() => location.reload()}>Tentar de novo</button></div></Vazio>
        : carregando || !questoes.length ? <Abertura texto="Carregando o banco de questões" />
        : (
          <Suspense fallback={<Carregando />}>
            <Routes>
              <Route path="/" element={<Painel />} />
              <Route path="/questoes" element={<Questoes />} />
              <Route path="/favoritas" element={<Questoes favoritas />} />
              <Route path="/questoes/:id" element={<QuestaoPagina />} />
              <Route path="/simulados" element={<Simulados />} />
              <Route path="/simulados/novo" element={<NovoSimulado />} />
              <Route path="/simulados/:id" element={<Resolver />} />
              <Route path="/revisao" element={<Revisao />} />
              <Route path="/revisao/:id" element={<QuestaoPagina contexto="revisao" />} />
              <Route path="/desempenho" element={<Desempenho />} />
              <Route path="/biblioteca" element={<Biblioteca />} />
              <Route path="/configuracoes" element={<Configuracoes />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        )}
      <Toasts itens={toasts} />
    </Layout>
  );
}

createRoot(document.getElementById('raiz')!).render(
  <React.StrictMode><BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}><Provedor><Rotas /></Provedor></BrowserRouter></React.StrictMode>,
);
