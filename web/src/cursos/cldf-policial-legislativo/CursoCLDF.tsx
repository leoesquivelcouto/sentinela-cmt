// Curso "CLDF · Policial Legislativo": provas oficiais da Polícia Legislativa da Câmara Legislativa
// do DF (Cespe/UnB 2005 e FCC 2018, cargos de nível médio e superior), questões inéditas no estilo de
// cada banca, simulados nos formatos dos dois editais e a página "O que cai". A configuração fica em config.ts.
import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { AmbienteCurso } from '../comum/AmbienteCurso.tsx';
import { CONFIG_CLDF } from './config.ts';

const EditalPagina = lazy(() => import('./EditalPagina.tsx'));

export default function CursoCLDF() {
  return <AmbienteCurso config={CONFIG_CLDF} rotasExtras={<Route path="edital" element={<EditalPagina />} />} />;
}
