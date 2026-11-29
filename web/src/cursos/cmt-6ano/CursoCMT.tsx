// Curso "Colégio Militar Tiradentes · 6º ano": ambiente completo, montado pela
// plataforma em /cursos/cmt-6ano. As páginas do curso continuam usando os próprios
// caminhos ("/questoes", "/simulados"…) e a base é acrescentada por BaseCurso.
import { Suspense, lazy, useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { useApp } from '../../store.tsx';
import { Abertura, Carregando, Vazio } from '../../components/ui.tsx';
import { BaseCurso, Navigate } from '../../plataforma/navegacao.tsx';
import { registrarAcesso } from '../../plataforma/cursos.ts';
import { Layout } from './Layout.tsx';

export const SLUG = 'cmt-6ano';
export const BASE = `/cursos/${SLUG}`;

const Painel = lazy(() => import('./paginas/Painel.tsx'));
const Questoes = lazy(() => import('./paginas/Questoes.tsx'));
const QuestaoPagina = lazy(() => import('./paginas/QuestaoPagina.tsx'));
const Simulados = lazy(() => import('./paginas/Simulados.tsx'));
const NovoSimulado = lazy(() => import('./paginas/NovoSimulado.tsx'));
const Resolver = lazy(() => import('./paginas/Resolver.tsx'));
const Biblioteca = lazy(() => import('./paginas/Biblioteca.tsx'));
const Desempenho = lazy(() => import('./paginas/Desempenho.tsx'));
const Revisao = lazy(() => import('./paginas/Revisao.tsx'));
const Configuracoes = lazy(() => import('./paginas/Configuracoes.tsx'));

export default function CursoCMT() {
  const { carregarBanco, carregando, erroBanco, questoes } = useApp();
  useEffect(() => { carregarBanco(); registrarAcesso(SLUG); }, [carregarBanco]);
  return (
    <BaseCurso base={BASE}>
      <Layout>
        {erroBanco ? <Vazio icone={<AlertTriangle />} titulo="Não foi possível carregar o banco de questões">{erroBanco}<div style={{ marginTop: 12 }}><button className="btn btn-primario" onClick={() => location.reload()}>Tentar de novo</button></div></Vazio>
          : carregando || !questoes.length ? <Abertura texto="Carregando o banco de questões" />
          : (
            <Suspense fallback={<Carregando />}>
              <Routes>
                <Route index element={<Painel />} />
                <Route path="questoes" element={<Questoes />} />
                <Route path="favoritas" element={<Questoes favoritas />} />
                <Route path="questoes/:id" element={<QuestaoPagina />} />
                <Route path="simulados" element={<Simulados />} />
                <Route path="simulados/novo" element={<NovoSimulado />} />
                <Route path="simulados/:id" element={<Resolver />} />
                <Route path="revisao" element={<Revisao />} />
                <Route path="revisao/:id" element={<QuestaoPagina contexto="revisao" />} />
                <Route path="desempenho" element={<Desempenho />} />
                <Route path="biblioteca" element={<Biblioteca />} />
                <Route path="configuracoes" element={<Configuracoes />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          )}
      </Layout>
    </BaseCurso>
  );
}
