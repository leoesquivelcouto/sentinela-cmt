import { semMarcas } from '../../../../../shared/marcas.ts';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from '../../../plataforma/navegacao.tsx';
import { CalendarClock, ClipboardList, PartyPopper, Play, Repeat } from 'lucide-react';
import { useApp } from '../../../store.tsx';
import { get } from '../../../api.ts';
import { Carregando, SeloOrigem, Vazio, dataCurta } from '../../../components/ui.tsx';
import { codificarFiltro } from '../../../util.ts';
import { SEQ_KEY } from './Questoes.tsx';
import { INTERVALOS } from '../../../../../shared/stats.ts';

export default function Revisao() {
  const { porId, progresso } = useApp();
  const nav = useNavigate();
  const [dados, setDados] = useState<{ itens: any[]; pendentes: string[] } | null>(null);
  const [aba, setAba] = useState<'hoje' | 'caderno' | 'dominadas'>('hoje');
  useEffect(() => { get('/api/revisao').then(setDados).catch(() => setDados({ itens: [], pendentes: [] })); }, [progresso.revisaoPendentes]);
  const grupos = useMemo(() => {
    const it = dados?.itens ?? [];
    return { hoje: it.filter(i => dados!.pendentes.includes(i.questao_id)), caderno: it.filter(i => i.proxima), dominadas: it.filter(i => !i.proxima) };
  }, [dados]);
  if (!dados) return <Carregando />;
  const iniciar = (ids: string[]) => { try { sessionStorage.setItem(SEQ_KEY, JSON.stringify(ids)); } catch { /* */ } nav(`/revisao/${ids[0]}`); };
  const lista = grupos[aba];
  return (
    <>
      <div className="cabecalho-pagina">
        <div><span className="sobretitulo">Repetição espaçada</span><h1>Caderno de erros</h1>
          <p>Toda questão que você erra entra aqui. A cada acerto ela volta mais tarde ({INTERVALOS.join(', ')} dias); depois de cinco acertos seguidos, é considerada dominada. Um erro a traz de volta ao início.</p></div>
        <div className="linha">
          <Link className="btn btn-sec" to={`/simulados/novo?f=${codificarFiltro({ situacao: ['erradas'] })}`}><ClipboardList size={16} />Simulado com erradas</Link>
          <button className="btn btn-primario" disabled={!grupos.hoje.length} onClick={() => iniciar(grupos.hoje.map(i => i.questao_id))}><Play size={16} />Revisar agora ({grupos.hoje.length})</button>
        </div>
      </div>
      <div className="chips" style={{ marginBottom: 12 }}>
        {([['hoje', `Para hoje (${grupos.hoje.length})`], ['caderno', `No caderno (${grupos.caderno.length})`], ['dominadas', `Dominadas (${grupos.dominadas.length})`]] as const).map(([v, r]) => <button key={v} className="chip" aria-pressed={aba === v} onClick={() => setAba(v)}>{r}</button>)}
      </div>
      <section className="cartao">
        {lista.length === 0 ? (
          aba === 'hoje'
            ? <Vazio icone={grupos.caderno.length ? <PartyPopper /> : <Repeat />} titulo={grupos.caderno.length ? 'Nada para revisar hoje' : 'Seu caderno de erros está vazio'}>{grupos.caderno.length ? `A próxima revisão é em ${dataCurta(grupos.caderno[0].proxima)}.` : 'Quando você errar uma questão, ela aparecerá aqui para revisão.'}</Vazio>
            : <Vazio icone={<Repeat />} titulo="Nada aqui ainda" />
        ) : (
          <div className="lista">
            {lista.map(i => { const q = porId.get(i.questao_id); if (!q) return null; return (
              <Link key={i.questao_id} to={`/revisao/${q.id}`} className="lista-item" onClick={() => { try { sessionStorage.setItem(SEQ_KEY, JSON.stringify(lista.map(x => x.questao_id))); } catch { /* */ } }}>
                <SeloOrigem q={q} curto />
                <span className="pequeno" style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{q.assunto} — {semMarcas(q.enunciado).slice(0, 90)}</span>
                <span className="etiqueta" title="Caixa de repetição">Nível {Math.min(i.caixa, 5)}/5</span>
                <span className="mini suave linha" style={{ gap: 4, minWidth: 90 }}><CalendarClock size={13} />{i.proxima ? dataCurta(i.proxima) : 'dominada'}</span>
              </Link>); })}
          </div>
        )}
      </section>
    </>
  );
}
