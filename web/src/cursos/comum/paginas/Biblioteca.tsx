import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Eye, FileArchive, FileSpreadsheet, FileText, FolderSearch, Search } from 'lucide-react';
import { get } from '../../../api.ts';
import { Carregando, Modal, Vazio } from '../../../components/ui.tsx';
import { normalizar } from '../../../../../shared/filters.ts';

interface Arquivo { id: string; url: string; titulo: string; descricao?: string; categoria: string; ano: number | null; disciplina: string; formato: string; tamanho: number; paginas: number | null; visualizavel: boolean; grupo?: string; variante?: string; grupoTitulo?: string }

const tam = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);
const ICONE: Record<string, typeof FileText> = { PDF: FileText, CSV: FileSpreadsheet, JSON: FileArchive, DOCX: FileText, MD: FileText, SQL: FileArchive };

function Visualizar({ a, fechar }: { a: Arquivo; fechar: () => void }) {
  const [texto, setTexto] = useState<string | null>(null);
  useEffect(() => { if (a.formato !== 'PDF') fetch(a.url).then(r => r.text()).then(setTexto).catch(() => setTexto('Não foi possível abrir o arquivo.')); }, [a]);
  return (
    <Modal titulo={a.titulo} aberto onFechar={fechar} largo rodape={<><a className="btn btn-sec" href={a.url} target="_blank" rel="noopener">Abrir em nova aba</a><a className="btn btn-primario" href={a.url} download><Download size={16} />Baixar ({tam(a.tamanho)})</a></>}>
      {a.formato === 'PDF' ? <iframe title={a.titulo} src={`${a.url}#view=FitH`} style={{ width: '100%', height: '72vh', border: '1px solid var(--linha)', borderRadius: 10, background: '#fff' }} />
        : texto == null ? <Carregando /> : <pre style={{ whiteSpace: 'pre-wrap', fontSize: 13, maxHeight: '70vh', overflow: 'auto', background: 'var(--superficie-2)', padding: 16, borderRadius: 10 }}>{texto}</pre>}
    </Modal>
  );
}

export default function Biblioteca() {
  const [dados, setDados] = useState<{ categorias: Record<string, string>; arquivos: Arquivo[] } | null>(null);
  const [erro, setErro] = useState('');
  const [sp, setSp] = useSearchParams();
  const [busca, setBusca] = useState('');
  const [cat, setCat] = useState<string>('todas');
  const [ano, setAno] = useState<number | null>(null);
  const [ver, setVer] = useState<Arquivo | null>(null);
  useEffect(() => { get('/api/biblioteca').then(setDados).catch(e => setErro(e.message)); }, []);
  useEffect(() => { const id = sp.get('arquivo'); if (id && dados) { const a = dados.arquivos.find(x => x.id === id); if (a) setVer(a); setSp({}, { replace: true }); } }, [dados]);
  const anos = useMemo(() => [...new Set((dados?.arquivos ?? []).map(a => a.ano).filter(Boolean) as number[])].sort(), [dados]);
  const lista = useMemo(() => {
    const ts = normalizar(busca).split(/\s+/).filter(Boolean);
    return (dados?.arquivos ?? []).filter(a => (cat === 'todas' || a.categoria === cat) && (!ano || a.ano === ano) && ts.every(t => normalizar(`${a.titulo} ${a.descricao ?? ''} ${a.url}`).includes(t)));
  }, [dados, busca, cat, ano]);
  // uma linha por prova (grupo); um ano pode ter mais de uma prova, e uma prova mais de um caderno
  const provasPorAno = useMemo(() => {
    const m = new Map<string, { ano: number; rotulo: string; sem: Arquivo[]; com?: Arquivo; gab: Arquivo[] }>();
    for (const a of dados?.arquivos ?? []) {
      if (!a.ano || !a.grupo?.startsWith('prova-')) continue;
      const e = m.get(a.grupo) ?? { ano: a.ano, rotulo: a.grupoTitulo ?? String(a.ano), sem: [], gab: [] };
      if (a.variante === 'sem_gabarito' && !a.url.includes('caderno')) e.sem.push(a);
      else if (a.variante === 'com_gabarito') e.com = a;
      else if (a.categoria.startsWith('gabaritos')) e.gab.push(a);
      m.set(a.grupo, e);
    }
    return [...m.values()].sort((a, b) => b.ano - a.ano || a.rotulo.localeCompare(b.rotulo));
  }, [dados]);

  if (erro) return <Vazio icone={<FolderSearch />} titulo="Não foi possível carregar a biblioteca">{erro}</Vazio>;
  if (!dados) return <Carregando />;
  const mostrandoProvas = cat === 'todas' && !busca && !ano;
  const varias = provasPorAno.some(e => e.rotulo !== String(e.ano));
  const comGab = provasPorAno.some(e => e.com);
  return (
    <>
      <div className="cabecalho-pagina">
        <div><span className="sobretitulo">Arquivos</span><h1>Biblioteca</h1><p>Provas originais, gabaritos, provas simuladas e materiais de apoio. Veja antes de baixar.</p></div>
      </div>
      {mostrandoProvas && (
        <section className="cartao" style={{ marginBottom: 18 }}>
          <div className="cartao-titulo" style={{ padding: '18px 20px 0' }}><h3>{varias ? 'Provas anteriores' : 'Provas por ano'}</h3><span className="mini suave">{comGab ? 'baixe com ou sem gabarito' : 'prova e gabarito oficial'}</span></div>
          <div className="rolavel-x">
            <table className="tabela blocos">
              <thead><tr><th>{varias ? 'Prova' : 'Ano'}</th><th>{varias ? 'Caderno' : 'Prova'}</th>{comGab && <th>Prova + gabarito</th>}<th>Gabaritos</th></tr></thead>
              <tbody>
                {provasPorAno.map(e => (
                  <tr key={e.rotulo}>
                    <td className={varias ? 'pequeno' : 'numero'} style={varias ? { fontWeight: 700 } : { fontSize: 17 }}>{e.rotulo}</td>
                    <td data-rot="Prova"><div className="coluna" style={{ gap: 4 }}>{e.sem.map(s => <div key={s.id} className="linha" style={{ flexWrap: 'nowrap' }}><button className="btn btn-fantasma btn-p" onClick={() => setVer(s)} title={s.titulo}><Eye size={14} />Ver{e.sem.length > 1 ? (s.titulo.includes('básicos') ? ' (básicos)' : ' (específicos)') : ''}</button><a className="btn btn-sec btn-p" href={s.url} download><Download size={14} />{tam(s.tamanho)}</a></div>)}</div></td>
                    {comGab && <td data-rot="Com gabarito">{e.com && <div className="linha" style={{ flexWrap: 'nowrap' }}><button className="btn btn-fantasma btn-p" onClick={() => setVer(e.com!)}><Eye size={14} />Ver</button><a className="btn btn-sec btn-p" href={e.com.url} download><Download size={14} />{tam(e.com.tamanho)}</a></div>}</td>}
                    <td data-rot="Gabaritos"><div className="chips">{e.gab.map(g => <button key={g.id} className="etiqueta" style={{ cursor: 'pointer' }} onClick={() => setVer(g)} title={g.descricao}>{g.categoria === 'gabaritos_oficiais' ? (g.titulo.includes('preliminar') ? 'Preliminar' : 'Oficial') : g.categoria === 'gabaritos_propostos' ? 'Proposto' : 'Transcrito'}</button>)}</div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <div className="linha" style={{ marginBottom: 12 }}>
        <div style={{ position: 'relative', flex: '1 1 260px' }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--suave)' }} />
          <input className="entrada" style={{ paddingLeft: 36 }} placeholder="Buscar por nome ou palavra-chave…" value={busca} onChange={e => setBusca(e.target.value)} aria-label="Buscar arquivos" />
        </div>
        <select className="entrada" style={{ width: 'auto' }} value={ano ?? ''} onChange={e => setAno(e.target.value ? Number(e.target.value) : null)} aria-label="Ano"><option value="">Todos os anos</option>{anos.map(a => <option key={a} value={a}>{a}</option>)}</select>
      </div>
      <div className="chips" style={{ marginBottom: 14 }}>
        <button className="chip" aria-pressed={cat === 'todas'} onClick={() => setCat('todas')}>Todas ({dados.arquivos.length})</button>
        {Object.entries(dados.categorias).map(([k, r]) => { const n = dados.arquivos.filter(a => a.categoria === k).length; return n ? <button key={k} className="chip" aria-pressed={cat === k} onClick={() => setCat(k)}>{r} ({n})</button> : null; })}
      </div>
      <section className="cartao">
        {lista.length === 0 ? <Vazio icone={<FolderSearch />} titulo="Nenhum arquivo encontrado">Tente outra palavra ou remova filtros.</Vazio> : (
          <div className="lista">
            {lista.map(a => {
              const I = ICONE[a.formato] ?? FileText;
              return (
                <div key={a.id} className="lista-item">
                  <span style={{ width: 40, height: 40, borderRadius: 10, display: 'grid', placeItems: 'center', background: 'var(--superficie-2)', border: '1px solid var(--linha)', flex: 'none', color: 'var(--latao)' }}><I size={19} /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700 }}>{a.titulo}</div>
                    <div className="mini suave">{dados.categorias[a.categoria]} · {a.formato}{a.paginas ? ` · ${a.paginas} p.` : ''} · {tam(a.tamanho)}{a.ano ? ` · ${a.ano}` : ''}</div>
                    {a.descricao && <div className="mini suave" style={{ marginTop: 2 }}>{a.descricao}</div>}
                  </div>
                  <div className="linha" style={{ flexWrap: 'nowrap' }}>
                    {a.visualizavel && <button className="btn btn-fantasma btn-p" onClick={() => setVer(a)}><Eye size={14} />Ver</button>}
                    <a className="btn btn-sec btn-p" href={a.url} download><Download size={14} />Baixar</a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      {ver && <Visualizar a={ver} fechar={() => setVer(null)} />}
    </>
  );
}
