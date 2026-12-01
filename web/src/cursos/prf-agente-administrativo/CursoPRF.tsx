// Curso "PRF · Agente Administrativo": provas oficiais da Polícia Rodoviária Federal
// (Cespe/UnB 2012 e Funcab 2014), questões inéditas no mesmo estilo de cada banca,
// simulados nos dois formatos e a página "O que cai". A configuração fica em config.ts.
import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { AmbienteCurso } from '../comum/AmbienteCurso.tsx';
import { CONFIG_PRF } from './config.ts';

const EditalPagina = lazy(() => import('./EditalPagina.tsx'));

export default function CursoPRF() {
  return <AmbienteCurso config={CONFIG_PRF} rotasExtras={<Route path="edital" element={<EditalPagina />} />} />;
}
