import { useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import type { FiltroQuestoes, Situacao } from '../../../shared/filters.ts';
import type { Questao } from '../../../shared/types.ts';
import { DIFICULDADES } from '../../../shared/types.ts';
import { useCurso } from '../plataforma/configCurso.tsx';

function alterna<T>(lista: T[] | undefined, v: T): T[] { const l = lista ?? []; return l.includes(v) ? l.filter(x => x !== v) : [...l, v]; }

export function opcoesDe(qs: Questao[]) {
  const assuntos: Record<string, string[]> = {};
  for (const q of qs) { const l = (assuntos[q.disciplina] ??= []); if (!l.includes(q.assunto)) l.push(q.assunto); }
  for (const l of Object.values(assuntos)) l.sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const anos = [...new Set(qs.map(q => q.ano))].sort();
  const provas = [...new Set(qs.filter(q => q.origem === 'real').map(q => q.prova))].sort().reverse();
  return { assuntos, anos, provas };
}

export function Filtros({ filtro, onChange, questoes, ocultar = [] }: { filtro: FiltroQuestoes; onChange: (f: FiltroQuestoes) => void; questoes: Questao[]; ocultar?: string[] }) {
  const cfg = useCurso();
  const op = useMemo(() => opcoesDe(questoes), [questoes]);
  const set = (p: Partial<FiltroQuestoes>) => onChange({ ...filtro, ...p });
  const todas = cfg.disciplinas.map(d => d.id);
  const nome = (id: string) => cfg.disciplinas.find(d => d.id === id)?.nome ?? id;
  const discs = filtro.disciplinas?.length ? filtro.disciplinas : todas;
  const SIT: [Situacao, string][] = [['nao_respondidas', 'Não respondidas'], ['respondidas', 'Respondidas'], ['acertadas', 'Acertadas'], ['erradas', 'Erradas'], ['favoritas', 'Favoritas']];
  const ativos = Object.entries(filtro).filter(([k, v]) => k !== 'busca' && v !== undefined && !(Array.isArray(v) && !v.length) && v !== 'todas' && !(k === 'incluirDependentes' && v === true)).length;
  return (
    <div className="filtros">
      <div className="linha entre"><strong>Filtros {ativos > 0 && <span className="etiqueta" style={{ marginLeft: 6 }}>{ativos}</span>}</strong>
        {ativos > 0 && <button className="btn btn-fantasma btn-p" onClick={() => onChange({ busca: filtro.busca })}><RotateCcw size={14} />Limpar</button>}</div>
      <div>
        <h4>Origem</h4>
        <div className="chips">{([['todas', 'Todas'], ['real', 'Reais'], ['inedita', 'Inéditas']] as const).map(([v, r]) => <button key={v} className="chip" aria-pressed={(filtro.origem ?? 'todas') === v} onClick={() => set({ origem: v })}>{r}</button>)}</div>
      </div>
      <div>
        <h4>Matéria</h4>
        <div className="chips">{cfg.disciplinas.map(({ id: v, nome: r }) => <button key={v} className="chip" aria-pressed={!!filtro.disciplinas?.includes(v)} onClick={() => set({ disciplinas: alterna(filtro.disciplinas, v), assuntos: filtro.assuntos?.filter(a => (alterna(filtro.disciplinas, v).length ? alterna(filtro.disciplinas, v) : todas).some(d => op.assuntos[d]?.includes(a))) })}>{r}</button>)}</div>
      </div>
      {!ocultar.includes('assuntos') && (
        <div>
          <h4>Assuntos</h4>
          {discs.map(d => (
            <div key={d} style={{ marginBottom: 10 }}>
              {discs.length > 1 && <div className="mini suave" style={{ marginBottom: 5 }}>{nome(d)}</div>}
              <div className="chips">{(op.assuntos[d] ?? []).map(a => <button key={a} className="chip" style={{ fontSize: 12.5, padding: '5px 10px' }} aria-pressed={!!filtro.assuntos?.includes(a)} onClick={() => set({ assuntos: alterna(filtro.assuntos, a) })}>{a}</button>)}</div>
            </div>
          ))}
        </div>
      )}
      <div>
        <h4>Ano da prova</h4>
        <div className="chips">{op.anos.map(a => <button key={a} className="chip" style={{ fontSize: 12.5, padding: '5px 10px' }} aria-pressed={!!filtro.anos?.includes(a)} onClick={() => set({ anos: alterna(filtro.anos, a) })}>{a}</button>)}</div>
        <span className="ajuda">Para inéditas, vale o ano da prova em que se baseiam.</span>
      </div>
      {op.provas.length > op.anos.length && (
        <div>
          <h4>Prova</h4>
          <div className="chips">{op.provas.map(p => <button key={p} className="chip" style={{ fontSize: 12.5, padding: '5px 10px' }} aria-pressed={!!filtro.provas?.includes(p)} onClick={() => set({ provas: alterna(filtro.provas, p) })}>{p}</button>)}</div>
          <span className="ajuda">Inéditas entram junto com a prova em que se baseiam.</span>
        </div>
      )}
      <div>
        <h4>Dificuldade</h4>
        <div className="chips">{DIFICULDADES.map(d => <button key={d} className="chip" aria-pressed={!!filtro.dificuldades?.includes(d)} onClick={() => set({ dificuldades: alterna(filtro.dificuldades, d) })}>{d}</button>)}</div>
      </div>
      <div>
        <h4>Situação</h4>
        <div className="chips">{SIT.map(([v, r]) => <button key={v} className="chip" aria-pressed={!!filtro.situacao?.includes(v)} onClick={() => set({ situacao: alterna(filtro.situacao, v) })}>{r}</button>)}</div>
        <span className="ajuda">Com mais de uma marcada, valem as questões que se encaixam em qualquer uma (pela sua última tentativa).</span>
      </div>
      {!ocultar.includes('tipos') && (
        <div>
          <h4>Formato</h4>
          <div className="chips">{([['me', 'Múltipla escolha'], ['ce', 'Certo/Errado'], ['red', 'Redação']] as const).map(([v, r]) => <button key={v} className="chip" aria-pressed={!!filtro.tipos?.includes(v)} onClick={() => set({ tipos: alterna(filtro.tipos, v) })}>{r}</button>)}</div>
        </div>
      )}
      <label className="linha pequeno" style={{ gap: 8, cursor: 'pointer', alignItems: 'flex-start' }}>
        <input type="checkbox" checked={filtro.incluirDependentes !== false} onChange={e => set({ incluirDependentes: e.target.checked ? undefined : false })} style={{ marginTop: 3 }} />
        <span>Incluir questões que exigem consultar a prova original<div className="mini suave">Textos e imagens de terceiros aparecem resumidos; a prova original abre com um clique.</div></span>
      </label>
    </div>
  );
}
