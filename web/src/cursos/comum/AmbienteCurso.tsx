// Ambiente completo de um curso: moldura, carregamento do banco e rotas das páginas
// de estudo. Cada curso entra com a sua configuração (ver plataforma/configCurso.tsx)
// e, se quiser, com páginas extras.
import { Suspense, lazy, useEffect, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { useApp } from '../../store.tsx';
import { Abertura, Carregando, Vazio } from '../../components/ui.tsx';
import { BaseCurso, Navigate } from '../../plataforma/navegacao.tsx';
import { registrarAcesso } from '../../plataforma/cursos.ts';
import { ProvedorCurso, type ConfigCurso } from '../../plataforma/configCurso.tsx';
import { Layout } from './Layout.tsx';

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

export function AmbienteCurso({ config, rotasExtras }: { config: ConfigCurso; rotasExtras?: ReactNode }) {
  const { carregarBanco, carregando, erroBanco, bancoCurso } = useApp();
  useEffect(() => {
    carregarBanco({ slug: config.slug, dados: config.dados, biblioteca: config.biblioteca, provas: config.provas, progresso: config.progresso });
    registrarAcesso(config.slug);
  }, [carregarBanco, config]);
  const pronto = bancoCurso === config.slug && !carregando;
  return (
    <ProvedorCurso config={config}>
      <BaseCurso base={`/cursos/${config.slug}`}>
        <Layout>
          {erroBanco ? <Vazio icone={<AlertTriangle />} titulo="Não foi possível carregar o banco de questões">{erroBanco}<div style={{ marginTop: 12 }}><button className="btn btn-primario" onClick={() => location.reload()}>Tentar de novo</button></div></Vazio>
            : !pronto ? <Abertura texto="Carregando o banco de questões" />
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
                  {rotasExtras}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            )}
        </Layout>
      </BaseCurso>
    </ProvedorCurso>
  );
}
