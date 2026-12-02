// "O que cai": estrutura das quatro provas da Polícia Legislativa da CLDF (Cespe 2005 e FCC 2018),
// critérios de correção, conteúdo programático, o que mudou na legislação e a frequência real dos assuntos no banco.
import { useMemo, useState } from 'react';
import { AlertTriangle, BookMarked, CalendarClock, ChevronDown, ChevronUp, Gauge, History, Lightbulb, ListChecks, Scale, ScrollText } from 'lucide-react';
import { Link } from '../../plataforma/navegacao.tsx';
import { useApp } from '../../store.tsx';
import { useCurso } from '../../plataforma/configCurso.tsx';
import { Barra, pct } from '../../components/ui.tsx';
import { codificarFiltro } from '../../util.ts';

const PROGRAMA: { area: string; nota: string; blocos: { titulo: string; itens: string[] }[] }[] = [
  {
    area: 'Conhecimentos gerais (P1)', nota: 'FCC 2018: Agente 40 questões, Inspetor 30 · Cespe 2005: 50 itens',
    blocos: [
      { titulo: 'Língua Portuguesa', itens: ['Compreensão e interpretação de textos de gêneros variados; tipos e gêneros textuais', 'Ortografia, acentuação e pontuação', 'Classes de palavras, flexão nominal e verbal, tempos, modos e vozes verbais', 'Pronomes: emprego, formas de tratamento e colocação', 'Coesão textual, sintaxe, concordância, regência e crase', 'Redação: reconhecimento de frases corretas; correspondência oficial (Manual de Redação da Presidência)'] },
      { titulo: 'Processo legislativo: Lei Orgânica do DF e Regimento Interno', itens: ['Constituição Federal: organização do Estado e Poder Legislativo', 'Lei Orgânica do DF: organização do DF, competências, organização dos Poderes, Legislativo e Executivo, tributação e orçamento', 'Lei Complementar distrital n.º 13/1996 (elaboração, redação e alteração das leis)', 'Regimento Interno da CLDF (Resolução n.º 167/2000, consolidada pela Resolução n.º 218/2005): Mesa, comissões, sessões, proposições e votações'] },
      { titulo: 'Realidade do Distrito Federal', itens: ['História: a mudança da capital, a construção de Brasília e o governo JK', 'Geografia, demografia e economia do DF e da RIDE (LC federal n.º 94/1998)', 'Urbanismo do Plano Piloto, arquitetura e patrimônio', 'Cultura, política e atualidades do DF', 'Não foi cobrada na prova de Inspetor de 2005'] },
      { titulo: 'Legislação do servidor do DF (Agente 2018)', itens: ['Lei Complementar distrital n.º 840/2011: provimento, posse, exercício, estágio probatório, direitos, deveres, regime e processo disciplinar', 'Lei Complementar distrital n.º 769/2008 (regime próprio de previdência do DF)', 'No edital de 2018 do Inspetor, esse conteúdo entra em Direito Administrativo'] },
      { titulo: 'Língua estrangeira (Inspetor 2018)', itens: ['Inglês ou espanhol, à escolha do candidato na inscrição', 'Compreensão de textos e itens gramaticais relevantes para o sentido', 'Duas questões no caderno (29 e 30), na versão da língua escolhida'] },
    ],
  },
  {
    area: 'Conhecimentos específicos (P2)', nota: 'FCC 2018: 30 questões (peso 2 Agente, 3 Inspetor) · Cespe 2005: 70 itens',
    blocos: [
      { titulo: 'Direito Constitucional', itens: ['Princípios fundamentais; direitos e garantias individuais, coletivos, sociais e políticos; nacionalidade', 'Remédios constitucionais: habeas corpus, mandado de segurança, ação popular', 'Organização do Estado e da administração pública; servidores e acumulação de cargos', 'Poderes Legislativo (imunidades e processo legislativo), Executivo e Judiciário; Forças Armadas', 'Poder constituinte, emendas e controle de constitucionalidade'] },
      { titulo: 'Direito Administrativo', itens: ['Administração direta e indireta; princípios', 'Atos administrativos: elementos, atributos, vícios, anulação e revogação', 'Poderes administrativos, poder de polícia, serviços públicos, concessão e permissão', 'Responsabilidade civil do Estado; controle da administração; bens públicos', 'Licitações e contratos (o edital citava a Lei n.º 8.666/1993); processo administrativo (Lei n.º 9.784/1999, recepcionada pela Lei distrital n.º 2.834)'] },
      { titulo: 'Direito Penal', itens: ['Crime e contravenção; iter criminis, tentativa, desistência e arrependimento', 'Tipicidade, ilicitude e culpabilidade; excludentes; erro; dolo e culpa', 'Crimes contra a vida, a fé pública e a administração pública', 'Imunidades parlamentares e prerrogativas de função', 'Legislação especial: drogas, ECA, consumidor, crimes hediondos, ordem tributária'] },
      { titulo: 'Direito Processual Penal', itens: ['Inquérito policial: instauração, prazos, sigilo, indiciamento e arquivamento', 'Jurisdição e competência', 'Prisão em flagrante, preventiva e especial; fiança e liberdade provisória', 'Provas: corpo de delito, interrogatório, testemunhas, reconhecimento de pessoas e coisas', 'Citações e intimações; recursos; habeas corpus; Juizados Especiais'] },
      { titulo: 'Segurança pública (2018)', itens: ['Polícia Legislativa da CLDF (Resolução n.º 223/2006)', 'Lei n.º 4.878/1965 (regime disciplinar dos policiais civis da União e do DF)', 'Lei n.º 9.266/1996 (carreira da Polícia Federal) e Lei n.º 10.446/2002 (atribuições da PF)', 'Lei n.º 11.473/2007 (Força Nacional e cooperação federativa)', 'Lei n.º 12.681/2012 (Sinesp)'] },
      { titulo: 'Técnicas policiais e primeiros socorros (Policial 2005)', itens: ['Armamento e tiro; segurança no manuseio', 'Defesa pessoal, imobilização, uso de algemas e condução de detidos', 'Abordagem, busca pessoal, ronda e segurança de instalações', 'Primeiros socorros: avaliação da vítima, hemorragias e choque, traumas, convulsões, intoxicações e obstrução de vias aéreas'] },
    ],
  },
];

const MUDANCAS: { quando: string; texto: string; tipo: 'novo' | 'alerta' | 'estavel' }[] = [
  { quando: '2005 → 2018', tipo: 'estavel', texto: 'Português, Lei Orgânica e Regimento Interno da CLDF, Realidade do DF e o núcleo de Direito Constitucional, Administrativo, Penal e Processual Penal aparecem nos dois concursos.' },
  { quando: 'Edital 2018', tipo: 'novo', texto: 'A FCC trocou os itens de certo ou errado por múltipla escolha (A–E), deu peso maior aos conhecimentos específicos, incluiu Legislação do servidor do DF (Agente), língua estrangeira (Inspetor) e Segurança pública, e deixou de cobrar técnicas policiais e primeiros socorros na prova escrita.' },
  { quando: '2011', tipo: 'alerta', texto: 'A Lei Complementar distrital n.º 840/2011 passou a reger os servidores do DF, no lugar da Lei n.º 8.112/1990 aplicada ao DF. No mesmo ano, a Lei n.º 12.403/2011 reformou prisão, fiança e liberdade provisória no CPP.' },
  { quando: '2019', tipo: 'alerta', texto: 'O Pacote Anticrime (Lei n.º 13.964/2019) mexeu no arquivamento do inquérito e na prisão preventiva. A EC n.º 103/2019 reformou a previdência dos servidores.' },
  { quando: '2021', tipo: 'alerta', texto: 'A Lei n.º 14.133/2021 substituiu a Lei n.º 8.666/1993 em licitações e contratos, e a Lei n.º 14.230/2021 reformou a Lei de Improbidade.' },
  { quando: 'Próximo edital', tipo: 'novo', texto: 'A presidência da CLDF anunciou a intenção de fazer um novo concurso, mas até a última verificação (dezembro de 2026) não havia banca nem edital publicados.' },
];

function Bloco({ titulo, itens }: { titulo: string; itens: string[] }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div style={{ borderTop: '1px solid var(--linha)', padding: '10px 0' }}>
      <button className="linha entre" style={{ width: '100%', background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'inherit', textAlign: 'left' }} onClick={() => setAberto(a => !a)} aria-expanded={aberto}>
        <strong className="pequeno">{titulo}</strong>{aberto ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      {aberto && <ul className="pequeno" style={{ margin: '8px 0 0', paddingLeft: 18, lineHeight: 1.55 }}>{itens.map(i => <li key={i}>{i}</li>)}</ul>}
    </div>
  );
}

export default function EditalPagina() {
  const { questoes } = useApp();
  const cfg = useCurso();
  const reais = useMemo(() => questoes.filter(q => q.origem === 'real'), [questoes]);
  const porDisc = useMemo(() => cfg.disciplinas.map(d => ({ ...d, n: reais.filter(q => q.disciplina === d.id).length })).filter(d => d.n).sort((a, b) => b.n - a.n), [reais, cfg]);
  const topAssuntos = useMemo(() => {
    const m = new Map<string, { disc: string; assunto: string; n: number; provas: Set<string> }>();
    for (const q of reais) {
      const k = q.disciplina + '|' + q.assunto;
      const e = m.get(k) ?? { disc: q.disciplina, assunto: q.assunto, n: 0, provas: new Set<string>() };
      e.n++; e.provas.add(q.prova); m.set(k, e);
    }
    return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 14);
  }, [reais]);
  const provas = useMemo(() => {
    const m = new Map<string, { prova: string; ano: number; formato: string; itens: number; anuladas: number }>();
    for (const q of reais) {
      const e = m.get(q.prova) ?? { prova: q.prova, ano: q.ano, formato: q.tipo === 'ce' ? 'Certo ou errado' : 'Múltipla escolha (A–E)', itens: 0, anuladas: 0 };
      e.itens++; if (q.status === 'anulada') e.anuladas++;
      m.set(q.prova, e);
    }
    return [...m.values()].sort((a, b) => b.ano - a.ano || a.prova.localeCompare(b.prova));
  }, [reais]);
  const letras = useMemo(() => {
    const me = reais.filter(q => q.tipo === 'me' && q.status === 'ok' && typeof q.gabarito === 'string');
    const c = new Map<string, number>();
    for (const q of me) c.set(q.gabarito as string, (c.get(q.gabarito as string) ?? 0) + 1);
    return { total: me.length, mais: [...c.entries()].sort((a, b) => b[1] - a[1])[0] };
  }, [reais]);
  const nomeD = (id: string) => cfg.disciplinas.find(d => d.id === id)?.nome ?? id;
  const maxDisc = Math.max(1, ...porDisc.map(d => d.n));

  return (
    <>
      <div className="cabecalho-pagina">
        <div><span className="sobretitulo">Edital e conteúdo</span><h1>O que cai na prova da Polícia Legislativa da CLDF</h1>
          <p>Como foram as provas de Agente (Policial Legislativo) e Inspetor nos concursos de 2005 e 2018, como cada banca corrige, o conteúdo programático e o que mudou na legislação desde então. As frequências abaixo vêm das {reais.length} questões oficiais do banco.</p></div>
      </div>

      <section className="cartao pad faixa" style={{ marginBottom: 16, borderColor: 'color-mix(in srgb, var(--latao) 40%, transparent)', background: 'var(--latao-claro)' }}>
        <div className="linha" style={{ flexWrap: 'nowrap', alignItems: 'flex-start', gap: 14 }}>
          <span className="icone-caixa" style={{ background: 'var(--superficie)' }}><CalendarClock size={20} /></span>
          <div><strong>Próximo concurso: anunciado pela CLDF, ainda sem banca e sem edital.</strong>
            <div className="pequeno" style={{ marginTop: 4 }}>Os dois últimos concursos tiveram bancas diferentes (Cespe/UnB em 2005, FCC em 2018), por isso o curso traz os dois formatos e os dois cargos. O núcleo do conteúdo se repetiu. Quando sair o novo edital, confira banca, formato e matérias.</div></div>
        </div>
      </section>

      <div className="grade g-2">
        <section className="cartao pad">
          <div className="cartao-titulo"><h3><ListChecks size={18} color="var(--latao)" />Estrutura das provas</h3></div>
          <div className="rolavel-x">
            <table className="tabela">
              <thead><tr><th>Edital e cargo</th><th>Formato</th><th>Composição</th></tr></thead>
              <tbody>
                <tr><td>FCC · n.º 4/2018 · Agente<div className="mini suave">nível médio · 3 vagas · R$ 10.650,18</div></td><td>70 questões A–E · 4 h</td><td className="pequeno">P1 (peso 1): Português 15, Processo legislativo 7, Realidade do DF 8, Legislação do servidor do DF 10 · P2 (peso 2): Administrativo 8, Constitucional 8, Penal 4, Processual Penal 4, Segurança pública 6</td></tr>
                <tr><td>FCC · n.º 4/2018 · Inspetor<div className="mini suave">superior em Direito · 1 vaga · R$ 15.879,40</div></td><td>60 questões A–E + 2 estudos de caso · 5 h</td><td className="pequeno">P1 (peso 1): Português 15, Processo legislativo 8, Realidade do DF 5, inglês ou espanhol 2 · P2 (peso 3): Constitucional 8, Administrativo 8, Penal 4, Processual Penal 4, Segurança pública 6</td></tr>
                <tr><td>Cespe/UnB · n.º 1/2005 · Policial Legislativo<div className="mini suave">nível médio · 20 vagas</div></td><td>120 itens C/E · 3 h 30</td><td className="pequeno">P1 básicos 50 (Português, Lei Orgânica e Regimento, Realidade do DF) · P2 específicos 70 (Constitucional, Administrativo, Penal, Processual Penal, primeiros socorros e técnicas policiais)</td></tr>
                <tr><td>Cespe/UnB · n.º 1/2005 · Inspetor<div className="mini suave">superior em Direito · 2 vagas</div></td><td>120 itens C/E + redação · 4 h 30</td><td className="pequeno">P1 básicos 50 (Português, Lei Orgânica e Regimento) · P2 específicos 70 (Constitucional, Administrativo, Penal e Processual Penal)</td></tr>
              </tbody>
            </table>
          </div>
          <p className="mini suave" style={{ margin: '10px 0 0' }}>Depois da prova escrita, os dois concursos tiveram teste de aptidão física, avaliação psicológica, investigação de conduta, exame de saúde e curso de formação. Remunerações iniciais do edital de 2018.</p>
        </section>

        <section className="cartao pad">
          <div className="cartao-titulo"><h3><Scale size={18} color="var(--latao)" />Como cada banca corrige</h3></div>
          <ul className="pequeno" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
            <li><strong>FCC (2018):</strong> não há desconto por erro. Os acertos de cada prova viram nota padronizada (a média dos candidatos vale 50), multiplicada pelo peso: 1 em conhecimentos gerais e 2 (Agente) ou 3 (Inspetor) em específicos. Habilitava-se com <strong>180</strong> pontos (Agente) ou <strong>240</strong> (Inspetor) nessa escala.</li>
            <li><strong>Cespe (2005):</strong> item certo soma 1, item errado desconta 1, em branco vale zero. Mínimos para os dois cargos: <strong>10</strong> pontos em básicos, <strong>21</strong> em específicos e <strong>36</strong> no total.</li>
          </ul>
          <div className="feedback neutro" style={{ marginTop: 12 }}><Gauge size={18} /><div className="corpo pequeno">Os simulados calculam a <strong>pontuação com pesos</strong> nas questões de múltipla escolha (soma bruta, já que a nota padronizada depende dos outros candidatos) e a <strong>nota líquida</strong> nos itens de certo ou errado, comparando com os mínimos de 2005. <Link to="/simulados/novo">Montar simulado</Link></div></div>
        </section>
      </div>

      <section className="cartao pad" style={{ marginTop: 16 }}>
        <div className="cartao-titulo"><h3><History size={18} color="var(--latao)" />O conteúdo muda de um concurso para outro?</h3></div>
        <p className="pequeno" style={{ marginTop: 0 }}>O núcleo jurídico e distrital se mantém; mudam o formato, os pesos e a legislação citada. Comparando os editais de 2005 e 2018 com as leis em vigor hoje:</p>
        <div className="lista">
          {MUDANCAS.map(m => (
            <div key={m.quando} className="lista-item" style={{ cursor: 'default', alignItems: 'flex-start' }}>
              <span className={`etiqueta ${m.tipo === 'estavel' ? 'ok' : m.tipo === 'novo' ? 'latao' : ''}`} style={{ flex: 'none', minWidth: 112, justifyContent: 'center', ...(m.tipo === 'alerta' ? { background: 'var(--erro-claro)', color: 'var(--erro)' } : {}) }}>{m.quando}</span>
              <span className="pequeno" style={{ lineHeight: 1.55 }}>{m.texto}</span>
            </div>
          ))}
        </div>
        <div className="feedback neutro" style={{ marginTop: 12 }}><AlertTriangle size={18} /><div className="corpo pequeno">Questões antigas sobre a Lei n.º 8.666/1993, a Lei n.º 6.368/1976 (drogas), a prisão administrativa, a fiança antes de 2011 e a previdência antes de 2019 continuam no banco porque treinam o estilo das bancas, mas trazem uma <strong>nota de atualização</strong> ou o comentário sobre a lei atual na resolução.</div></div>
      </section>

      <div className="grade g-split" style={{ marginTop: 16 }}>
        <section className="cartao pad">
          <div className="cartao-titulo"><h3><BookMarked size={18} color="var(--latao)" />Assuntos que mais caíram</h3><span className="mini suave">questões oficiais, todas as provas</span></div>
          <div className="lista">
            {topAssuntos.map(a => (
              <Link key={a.disc + a.assunto} className="lista-item" to={`/questoes?f=${codificarFiltro({ disciplinas: [a.disc], assuntos: [a.assunto] })}`}>
                <span style={{ flex: 1, minWidth: 0 }}><strong className="pequeno">{a.assunto}</strong><div className="mini suave">{nomeD(a.disc)} · em {a.provas.size} de {provas.length} provas</div></span>
                <span className="numero" style={{ fontSize: 18 }}>{a.n}</span>
              </Link>
            ))}
          </div>
        </section>
        <section className="cartao pad">
          <div className="cartao-titulo"><h3>Peso de cada matéria</h3></div>
          <div className="coluna" style={{ gap: 12 }}>
            {porDisc.map((d, i) => (
              <div key={d.id}>
                <div className="linha entre pequeno" style={{ marginBottom: 6 }}><strong>{d.nome}</strong><span className="mini suave">{d.n} questões · {pct(d.n / Math.max(1, reais.length))}</span></div>
                <Barra pct={d.n / maxDisc} tipo={i % 2 === 0 ? 'latao' : undefined} />
              </div>
            ))}
          </div>
          {letras.mais && <>
            <hr className="separador" />
            <div className="pequeno"><Lightbulb size={15} style={{ verticalAlign: -2, color: 'var(--latao)' }} /> Nas {letras.total} questões de múltipla escolha válidas da FCC, a letra mais frequente no gabarito foi <strong>{letras.mais[0]}</strong>, com {pct(letras.mais[1] / letras.total)}. É uma diferença pequena: resolva pelo conteúdo.</div>
          </>}
        </section>
      </div>

      <section className="cartao pad" style={{ marginTop: 16 }}>
        <div className="cartao-titulo"><h3><ScrollText size={18} color="var(--latao)" />Conteúdo programático</h3><span className="mini suave">editais de 2005 e 2018, resumidos</span></div>
        <div className="grade g-2" style={{ alignItems: 'start' }}>
          {PROGRAMA.map(p => (
            <div key={p.area}>
              <div className="linha entre" style={{ marginBottom: 4 }}><strong>{p.area}</strong></div>
              <div className="mini suave" style={{ marginBottom: 6 }}>{p.nota}</div>
              {p.blocos.map(b => <Bloco key={b.titulo} titulo={b.titulo} itens={b.itens} />)}
            </div>
          ))}
        </div>
        <p className="mini suave" style={{ margin: '12px 0 0' }}>O texto integral dos editais e das três retificações de 2018 está na <Link to="/biblioteca">Biblioteca</Link>.</p>
      </section>

      <section className="cartao pad" style={{ marginTop: 16 }}>
        <div className="cartao-titulo"><h3>Provas deste curso</h3><span className="mini suave">gabaritos oficiais definitivos</span></div>
        <div className="rolavel-x">
          <table className="tabela">
            <thead><tr><th>Prova</th><th>Formato</th><th>Questões</th><th>Anuladas</th><th></th></tr></thead>
            <tbody>{provas.map(p => (
              <tr key={p.prova}><td>{p.prova}</td><td className="pequeno">{p.formato}</td><td className="numero">{p.itens}</td><td className="numero">{p.anuladas}</td>
                <td><Link className="btn btn-fantasma btn-p" to={`/questoes?f=${codificarFiltro({ provas: [p.prova], origem: 'real' })}`}>Ver questões</Link></td></tr>
            ))}</tbody>
          </table>
        </div>
        <p className="mini suave" style={{ margin: '10px 0 0' }}>Cada questão oficial tem duas inéditas no mesmo estilo e nível da banca que a aplicou, com resolução comentada. Na prova de Inspetor de 2018, as questões 29 e 30 aparecem nas duas versões (inglês e espanhol).</p>
      </section>
    </>
  );
}
