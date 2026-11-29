// Curso "SEEDF · Professor de Educação Básica e Pedagogo": provas da Secretaria de
// Estado de Educação do DF (Quadrix e Cespe), questões inéditas no mesmo estilo,
// simulados no formato do edital e a página "O que cai". A configuração fica em config.ts.
import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { AmbienteCurso } from '../comum/AmbienteCurso.tsx';
import { CONFIG_SEEDF } from './config.ts';

const EditalPagina = lazy(() => import('./EditalPagina.tsx'));

export default function CursoSEEDF() {
  return <AmbienteCurso config={CONFIG_SEEDF} rotasExtras={<Route path="edital" element={<EditalPagina />} />} />;
}
