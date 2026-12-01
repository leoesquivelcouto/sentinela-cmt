// "O que cai": estrutura das duas provas (Cespe 2012 e Funcab 2014), critérios de correção,
// conteúdo programático, o que mudou na legislação e a frequência real dos assuntos no banco.
import { useMemo, useState } from 'react';
import { AlertTriangle, BookMarked, CalendarClock, ChevronDown, ChevronUp, Gauge, History, Lightbulb, ListChecks, Scale, ScrollText } from 'lucide-react';
import { Link } from '../../plataforma/navegacao.tsx';
import { useApp } from '../../store.tsx';
import { useCurso } from '../../plataforma/configCurso.tsx';
import { Barra, pct } from '../../components/ui.tsx';
import { codificarFiltro } from '../../util.ts';

const PROGRAMA: { area: string; nota: string; blocos: { titulo: string; itens: string[] }[] }[] = [
  {
    area: 'Conhecimentos básicos', nota: 'Funcab 2014: 24 questões · Cespe 2012: 50 itens',
    blocos: [
      { titulo: 'Língua Portuguesa', itens: ['Compreensão e interpretação de textos; tipologia textual', 'Ortografia oficial e acentuação gráfica', 'Emprego das classes de palavras e do sinal indicativo de crase', 'Sintaxe da oração e do período; pontuação', 'Concordância e regência nominal e verbal; significação das palavras', 'Redação de correspondências oficiais (Manual de Redação da Presidência da República)'] },
      { titulo: 'Ética e conduta pública', itens: ['Ética e moral; princípios e valores; ética e democracia; ética e função pública', 'Decreto n.º 1.171/1994 (Código de Ética Profissional do Servidor Público Civil do Poder Executivo Federal)', 'Decreto n.º 6.029/2007 (Sistema de Gestão da Ética do Poder Executivo Federal)', 'Lei n.º 8.112/1990: deveres, proibições, acumulação de cargos, responsabilidades e penalidades', 'Lei n.º 8.429/1992: disposições gerais e atos de improbidade administrativa'] },
      { titulo: 'Raciocínio lógico (2014)', itens: ['Estruturas lógicas; lógica de argumentação: analogias, inferências, deduções e conclusões', 'Lógica sentencial: proposições, tabelas-verdade, equivalências, leis de De Morgan, diagramas lógicos', 'Lógica de primeira ordem', 'Princípios de contagem e probabilidade; operações com conjuntos', 'Problemas aritméticos, geométricos e matriciais'] },
      { titulo: 'Noções de Matemática (2012)', itens: ['Números inteiros, racionais e reais; sistema legal de medidas e transformação de unidades', 'Razões, proporções, regras de três, divisão proporcional e médias', 'Porcentagem, juros simples e compostos, taxas e descontos', 'Equações e inequações de 1.º e 2.º graus; funções e gráficos', 'Progressões aritméticas e geométricas; funções exponenciais e logarítmicas'] },
      { titulo: 'Noções de Informática', itens: ['Editores de texto, planilhas e apresentações', 'Internet e intranet: conceitos, ferramentas e procedimentos', 'Navegadores, correio eletrônico, grupos de discussão, busca e pesquisa', 'Sistemas de informação e noções de segurança da informação', 'Na Funcab (2014) Informática passou para os conhecimentos específicos'] },
      { titulo: 'Legislação relativa à PRF', itens: ['Art. 144 da Constituição Federal: perfil constitucional e funções institucionais', 'Art. 20 do Código de Trânsito Brasileiro (Lei n.º 9.503/1997)', 'Decreto n.º 1.655/1995 (competências da PRF)', 'Decreto n.º 6.061/2007 (estrutura do Ministério da Justiça, hoje revogado)', 'Na Funcab (2014) esta matéria passou para os conhecimentos específicos'] },
    ],
  },
  {
    area: 'Conhecimentos específicos', nota: 'Funcab 2014: 36 questões · Cespe 2012: 70 itens',
    blocos: [
      { titulo: 'Noções de Direito Constitucional', itens: ['Constituição: conceito, classificações e princípios fundamentais', 'Direitos e garantias fundamentais: individuais e coletivos, sociais, nacionalidade, direitos políticos e partidos', 'Organização político-administrativa: União, estados, DF, municípios e territórios', 'Administração pública: disposições gerais e servidores públicos', 'Poderes Legislativo, Executivo e Judiciário; CNJ; funções essenciais à justiça'] },
      { titulo: 'Noções de Direito Administrativo', itens: ['Ato administrativo: conceito, requisitos, atributos, espécies, anulação, revogação e prescrição', 'Controle da administração: administrativo, legislativo e judicial', 'Agentes administrativos, poderes da administração e princípios básicos', 'Responsabilidade objetiva; improbidade; serviços públicos; administração direta e indireta', 'Lei n.º 8.112/1990; licitações e contratos (o edital citava a Lei n.º 8.666/1993); Lei n.º 9.784/1999'] },
      { titulo: 'Noções de Administração (2014)', itens: ['Evolução da administração pública e reforma do Estado; gestão pública × gestão privada; excelência nos serviços públicos', 'Gestão de pessoas: planejamento estratégico de RH, desempenho, clima e cultura, competências, qualidade de vida', 'Estrutura organizacional e departamentalização; liderança e motivação', 'Recrutamento e seleção; análise e descrição de cargos; educação corporativa e a distância'] },
      { titulo: 'Noções de Arquivologia (2014)', itens: ['Arquivística: princípios e conceitos', 'Gestão de documentos e protocolo: recebimento, registro, distribuição, tramitação e expedição', 'Classificação, arquivamento, ordenação e tabela de temporalidade', 'Acondicionamento, armazenamento, preservação e conservação'] },
      { titulo: 'Noções de Estatística (2012)', itens: ['Estatística descritiva: gráficos, tabelas, medidas de posição, dispersão, assimetria e curtose', 'Probabilidade: axiomas, probabilidade condicional e independência; variáveis aleatórias', 'Inferência estatística', 'Amostragem: aleatória simples, estratificada, sistemática e por conglomerados'] },
    ],
  },
];

const MUDANCAS: { quando: string; texto: string; tipo: 'novo' | 'alerta' | 'estavel' }[] = [
  { quando: '2012 → 2014', tipo: 'estavel', texto: 'Português, Ética, Informática, Legislação da PRF, Direito Constitucional e Direito Administrativo têm praticamente o mesmo programa nos dois editais, palavra por palavra.' },
  { quando: 'Edital 2014', tipo: 'novo', texto: 'A Funcab trocou Matemática e Estatística por Raciocínio Lógico, Administração e Arquivologia, e passou a prova para 60 questões de múltipla escolha com cinco alternativas e pesos diferentes por matéria.' },
  { quando: 'Depois de 2014', tipo: 'alerta', texto: 'O Decreto n.º 6.061/2007, citado em Legislação relativa à PRF, foi revogado. A estrutura do Ministério da Justiça e Segurança Pública, a que a PRF pertence, hoje está em decreto próprio.' },
  { quando: '2018', tipo: 'alerta', texto: 'Saiu a 3.ª edição do Manual de Redação da Presidência da República: acabou a distinção entre ofício, aviso e memorando (padrão ofício) e mudaram regras de fecho e de vocativo.' },
  { quando: '2019', tipo: 'alerta', texto: 'A EC n.º 104/2019 criou as polícias penais e incluiu-as no art. 144 da Constituição, ao lado da PRF.' },
  { quando: '2021', tipo: 'alerta', texto: 'A Lei n.º 14.133/2021 substituiu a Lei n.º 8.666/1993 em licitações e contratos, e a Lei n.º 14.230/2021 reformulou a Lei de Improbidade (dolo obrigatório, novas regras de prescrição e sanções).' },
  { quando: '2025-2026', tipo: 'novo', texto: 'A PRF pediu autorização para um novo concurso administrativo (264 vagas solicitadas). Até agora não há autorização, banca nem edital.' },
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
        <div><span className="sobretitulo">Edital e conteúdo</span><h1>O que cai na prova da PRF</h1>
          <p>Como foram as duas últimas provas de Agente Administrativo, como cada banca corrige, o conteúdo programático e o que mudou na legislação desde então. As frequências abaixo vêm das {reais.length} questões oficiais do banco.</p></div>
      </div>

      <section className="cartao pad faixa" style={{ marginBottom: 16, borderColor: 'color-mix(in srgb, var(--latao) 40%, transparent)', background: 'var(--latao-claro)' }}>
        <div className="linha" style={{ flexWrap: 'nowrap', alignItems: 'flex-start', gap: 14 }}>
          <span className="icone-caixa" style={{ background: 'var(--superficie)' }}><CalendarClock size={20} /></span>
          <div><strong>Próximo concurso: pedido de vagas em análise, sem banca e sem edital.</strong>
            <div className="pequeno" style={{ marginTop: 4 }}>Os dois últimos concursos tiveram bancas diferentes (Cespe/UnB em 2012, Funcab em 2014), por isso o curso traz os dois formatos. O núcleo do conteúdo se repetiu nos dois editais. Quando sair o novo edital, confira banca, formato e matérias.</div></div>
        </div>
      </section>

      <div className="grade g-2">
        <section className="cartao pad">
          <div className="cartao-titulo"><h3><ListChecks size={18} color="var(--latao)" />Estrutura das provas</h3></div>
          <div className="rolavel-x">
            <table className="tabela">
              <thead><tr><th>Edital</th><th>Formato</th><th>Composição</th></tr></thead>
              <tbody>
                <tr><td>Funcab · n.º 01/2014<div className="mini suave">216 vagas</div></td><td>60 questões, alternativas A–E</td><td className="pequeno">Português 12 (peso 2); Ética e Raciocínio lógico 6 cada (peso 1); Constitucional, Administrativo, Administração, Arquivologia, Informática e Legislação da PRF 6 cada (peso 1,5) · 90 pontos</td></tr>
                <tr><td>Cespe/UnB · n.º 1/2012<div className="mini suave">67 vagas</div></td><td>120 itens de certo ou errado</td><td className="pequeno">P1 básicos 50 (Português, Ética, Informática, Legislação da PRF, Matemática) e P2 específicos 70 (Constitucional, Administrativo, Estatística)</td></tr>
              </tbody>
            </table>
          </div>
          <p className="mini suave" style={{ margin: '10px 0 0' }}>As duas provas duraram 3 horas e 30 minutos e foram só objetivas, seguidas de investigação social. A prova de 2014 teve uma reaplicação em 22/06 para os candidatos cujos cadernos foram extraviados; as duas aplicações estão no banco.</p>
        </section>

        <section className="cartao pad">
          <div className="cartao-titulo"><h3><Scale size={18} color="var(--latao)" />Como cada banca corrige</h3></div>
          <ul className="pequeno" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
            <li><strong>Funcab (2014):</strong> cada questão certa vale o peso da matéria; não há desconto por erro. Era eliminado quem fizesse menos de <strong>30%</strong> dos 90 pontos.</li>
            <li><strong>Cespe (2012):</strong> item certo soma 1, item errado desconta 1, em branco vale zero. Mínimos: <strong>10</strong> pontos em básicos, <strong>21</strong> em específicos e <strong>36</strong> no total.</li>
          </ul>
          <div className="feedback neutro" style={{ marginTop: 12 }}><Gauge size={18} /><div className="corpo pequeno">Os simulados calculam a <strong>pontuação com pesos</strong> nas questões de múltipla escolha e a <strong>nota líquida</strong> nos itens de certo ou errado, comparando com os mínimos de cada edital. <Link to="/simulados/novo">Montar simulado</Link></div></div>
        </section>
      </div>

      <section className="cartao pad" style={{ marginTop: 16 }}>
        <div className="cartao-titulo"><h3><History size={18} color="var(--latao)" />O conteúdo muda de um concurso para outro?</h3></div>
        <p className="pequeno" style={{ marginTop: 0 }}>Pouco no núcleo, mais na legislação que ele cita. Comparando os editais de 2012 e 2014 com as leis em vigor hoje:</p>
        <div className="lista">
          {MUDANCAS.map(m => (
            <div key={m.quando} className="lista-item" style={{ cursor: 'default', alignItems: 'flex-start' }}>
              <span className={`etiqueta ${m.tipo === 'estavel' ? 'ok' : m.tipo === 'novo' ? 'latao' : ''}`} style={{ flex: 'none', minWidth: 112, justifyContent: 'center', ...(m.tipo === 'alerta' ? { background: 'var(--erro-claro)', color: 'var(--erro)' } : {}) }}>{m.quando}</span>
              <span className="pequeno" style={{ lineHeight: 1.55 }}>{m.texto}</span>
            </div>
          ))}
        </div>
        <div className="feedback neutro" style={{ marginTop: 12 }}><AlertTriangle size={18} /><div className="corpo pequeno">Questões antigas sobre a Lei n.º 8.666/1993, a improbidade antes de 2021, o Decreto n.º 6.061/2007 e o Manual de Redação de 2002 continuam no banco porque treinam o estilo das bancas, mas trazem uma <strong>nota de atualização</strong> no gabarito comentado.</div></div>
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
            <div className="pequeno"><Lightbulb size={15} style={{ verticalAlign: -2, color: 'var(--latao)' }} /> Nas {letras.total} questões de múltipla escolha, a letra mais frequente no gabarito foi <strong>{letras.mais[0]}</strong>, com {pct(letras.mais[1] / letras.total)}. É uma diferença pequena: resolva pelo conteúdo.</div>
          </>}
        </section>
      </div>

      <section className="cartao pad" style={{ marginTop: 16 }}>
        <div className="cartao-titulo"><h3><ScrollText size={18} color="var(--latao)" />Conteúdo programático</h3><span className="mini suave">editais de 2012 e 2014, resumidos</span></div>
        <div className="grade g-2" style={{ alignItems: 'start' }}>
          {PROGRAMA.map(p => (
            <div key={p.area}>
              <div className="linha entre" style={{ marginBottom: 4 }}><strong>{p.area}</strong></div>
              <div className="mini suave" style={{ marginBottom: 6 }}>{p.nota}</div>
              {p.blocos.map(b => <Bloco key={b.titulo} titulo={b.titulo} itens={b.itens} />)}
            </div>
          ))}
        </div>
        <p className="mini suave" style={{ margin: '12px 0 0' }}>O texto integral dos editais, com todos os subitens, está na <Link to="/biblioteca">Biblioteca</Link>.</p>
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
        <p className="mini suave" style={{ margin: '10px 0 0' }}>Cada questão oficial tem duas inéditas no mesmo estilo e nível da banca que a aplicou, com resolução comentada.</p>
      </section>
    </>
  );
}
