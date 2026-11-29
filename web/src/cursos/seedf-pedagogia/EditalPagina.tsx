// "O que cai": estrutura da prova, critérios de correção, conteúdo programático,
// o que mudou entre os editais e a frequência real dos assuntos nas provas do banco.
import { useMemo, useState } from 'react';
import { AlertTriangle, BookMarked, CalendarClock, ChevronDown, ChevronUp, Gauge, History, Lightbulb, ListChecks, Scale, ScrollText } from 'lucide-react';
import { Link } from '../../plataforma/navegacao.tsx';
import { useApp } from '../../store.tsx';
import { useCurso } from '../../plataforma/configCurso.tsx';
import { Barra, pct } from '../../components/ui.tsx';
import { codificarFiltro } from '../../util.ts';

const PROGRAMA: { area: string; nota: string; blocos: { titulo: string; itens: string[] }[] }[] = [
  {
    area: 'Conhecimentos básicos', nota: '40 itens · todos os cargos',
    blocos: [
      { titulo: 'Língua Portuguesa', itens: ['Compreensão e interpretação de textos de gêneros variados; tipos e gêneros textuais', 'Ortografia oficial; coesão textual (referenciação, substituição, conectores, tempos e modos verbais)', 'Morfossintaxe: classes de palavras, coordenação e subordinação, pontuação, concordância, regência, crase, colocação pronominal', 'Reescrita de frases e parágrafos: significação, substituição, reorganização de períodos e níveis de formalidade', 'Figuras de linguagem'] },
      { titulo: 'Uso de tecnologia na educação e informática básica', itens: ['Segurança da informação: vírus, pragas virtuais e backup', 'Plataforma Google: Sala de Aula, Documentos e Planilhas', 'Windows: edição de textos, planilhas e apresentações', 'Internet: conceitos, ferramentas e procedimentos', 'Organização e gerenciamento de arquivos, pastas e programas'] },
      { titulo: 'Noções de Direito Administrativo', itens: ['Estado, governo e administração pública; organização administrativa; administração direta e indireta', 'Agentes públicos, poderes administrativos e atos administrativos', 'Controle da administração e responsabilidade civil do Estado', 'LC n.º 840/2011 (Títulos I, II, V, VI e VII): cargos, deveres, regime disciplinar e processo disciplinar'] },
      { titulo: 'Conhecimentos do Distrito Federal', itens: ['Realidade étnica, social, histórica, geográfica, cultural, política e econômica do DF', 'RIDE – Região Integrada de Desenvolvimento do DF e Entorno (LC n.º 94/1998)', 'Atualidades: só na prova discursiva'] },
    ],
  },
  {
    area: 'Conhecimentos complementares', nota: '30 itens · cargos do magistério',
    blocos: [
      { titulo: 'Legislação', itens: ['Constituição Federal, arts. 205 a 214', 'LDB – Lei n.º 9.394/1996 (Títulos I a IX)', 'ECA – Lei n.º 8.069/1990 (Títulos I, II, IV e V – Conselho Tutelar)', 'Lei Brasileira de Inclusão – Lei n.º 13.146/2015 (direitos fundamentais e direito à educação)', 'DCN da Educação Infantil (Res. CNE/CEB 5/2009), do Ensino Fundamental de 9 anos (Res. 7/2010) e do Ensino Médio (Res. 3/2018)', 'Diretrizes operacionais da EJA alinhadas à PNA e à BNCC (Res. CNE/CEB 1/2021)', 'Reforma do Ensino Médio – Lei n.º 13.415/2017', 'Lei Orgânica do DF (Títulos I, II, III e VI)', 'Resolução n.º 2/2020-CEDF e Regimento Escolar da Rede Pública do DF', 'PDE 2015-2024, PNE 2014-2024 e Currículo em Movimento – Pressupostos Teóricos', 'II Plano Distrital de Política para Mulheres; Lei n.º 5.105/2013 (carreira Magistério)'] },
      { titulo: 'Temas educacionais e pedagógicos', itens: ['Planejamento: concepção, níveis, planejamento participativo, planos da escola, do ensino e da aula', 'Currículo do proposto à prática; TIC na educação; educação a distância', 'Educação para a diversidade, cidadania e direitos humanos; educação integral, do campo, ambiental e de jovens e adultos', 'Educação especial/inclusiva: fundamentos legais e papel do professor', 'Tendências pedagógicas; didática e prática histórico-cultural; relação professor-aluno; compromisso ético', 'Componentes do ensino: objetivos, conteúdos, métodos, estratégias e meios; interdisciplinaridade e transdisciplinaridade', 'Avaliação escolar; projeto político-pedagógico; políticas públicas; gestão democrática', 'Educação em direitos humanos: indígena, quilombola, relações étnico-raciais, gênero e diversidade'] },
    ],
  },
  {
    area: 'Conhecimentos específicos', nota: '50 itens · por cargo',
    blocos: [
      { titulo: 'Professor de Educação Básica – Atividades (anos iniciais)', itens: ['Educação e sociedade: dimensões filosófica, histórico-cultural e pedagógica; concepções pedagógicas', 'Currículo: teorias, diversidade, relações entre sujeitos, conhecimentos e realidades', 'Ensino e aprendizagem: relação professor-aluno, bases psicológicas, planejamento e seus elementos, teoria e prática', 'Formação continuada; metodologia de ensino e intencionalidade pedagógica', 'Andragogia e EJA: especificidades, inclusão social e educação ao longo da vida', 'Prática pedagógica nas áreas: linguagens, matemática, ciências da natureza e ciências humanas', 'Competências e habilidades da BNCC para a Educação Infantil e o Ensino Fundamental'] },
      { titulo: 'Pedagogo – Orientador Educacional', itens: ['Tendências pedagógicas; Currículo em Movimento (pedagogia histórico-crítica, psicologia histórico-cultural, eixos transversais)', 'Educação integral; planejamento e PPP; avaliação (da aprendizagem, institucional e em larga escala)', 'Escolarização na socioeducação; coordenação pedagógica; gestão democrática (Lei n.º 4.751/2012)', 'Origem, fundamentos legais e ética da orientação educacional; Orientação Pedagógica da OE (2019)', 'Inclusão, evasão, repetência e dificuldades de aprendizagem; transição escolar', 'Psicologia do desenvolvimento da infância à velhice'] },
    ],
  },
];

const MUDANCAS: { quando: string; texto: string; tipo: 'novo' | 'alerta' | 'estavel' }[] = [
  { quando: '2016 → 2022', tipo: 'estavel', texto: 'O núcleo da prova de Atividades se manteve: Português, legislação educacional (CF, LDB, ECA, LODF, PDE/PNE, Currículo em Movimento) e os mesmos temas pedagógicos — planejamento, currículo, tendências, didática, avaliação, EJA e inclusão.' },
  { quando: 'Edital 2022', tipo: 'novo', texto: 'Entraram BNCC (competências e habilidades), Lei Brasileira de Inclusão, informática com a plataforma Google (Sala de Aula, Documentos, Planilhas) e a Resolução n.º 2/2020-CEDF. As DCN passaram para os conhecimentos complementares.' },
  { quando: '2024', tipo: 'alerta', texto: 'A Lei n.º 14.945/2024 reformulou de novo o ensino médio (2.400 horas de formação geral básica), alterando pontos da Lei n.º 13.415/2017, que constava do edital de 2022.' },
  { quando: '2024-2025', tipo: 'alerta', texto: 'O PNE 2014-2024 foi prorrogado até 31/12/2025 (Lei n.º 14.934/2024), e o PDE do DF tinha vigência 2015-2024. Itens antigos sobre metas e prazos refletem os planos da época.' },
  { quando: 'Abril de 2026', tipo: 'novo', texto: 'Sancionado o novo PNE 2026-2036 (Lei n.º 15.388/2026). É provável que o próximo edital cite o novo plano no lugar do anterior.' },
  { quando: 'Outubro de 2026', tipo: 'novo', texto: 'A SEEDF contratou o Instituto Quadrix para o próximo concurso. O edital ainda não foi publicado; o termo de referência prevê prova objetiva, discursiva, estudo de caso, prova prática e avaliação de títulos, conforme o cargo.' },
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
    const m = new Map<string, { prova: string; ano: number; itens: number; anuladas: number; certos: number }>();
    for (const q of reais) {
      const e = m.get(q.prova) ?? { prova: q.prova, ano: q.ano, itens: 0, anuladas: 0, certos: 0 };
      e.itens++; if (q.status === 'anulada') e.anuladas++; else if (Array.isArray(q.gabarito) && q.gabarito[0] === 'C') e.certos++;
      m.set(q.prova, e);
    }
    return [...m.values()].sort((a, b) => b.ano - a.ano || a.prova.localeCompare(b.prova));
  }, [reais]);
  const nomeD = (id: string) => cfg.disciplinas.find(d => d.id === id)?.nome ?? id;
  const maxDisc = Math.max(1, ...porDisc.map(d => d.n));
  const validos = provas.reduce((s, p) => s + p.itens - p.anuladas, 0);
  const certos = provas.reduce((s, p) => s + p.certos, 0);

  return (
    <>
      <div className="cabecalho-pagina">
        <div><span className="sobretitulo">Edital e conteúdo</span><h1>O que cai na prova da SEEDF</h1>
          <p>Estrutura da prova, como ela é corrigida, o conteúdo programático do último edital e o que mudou na legislação desde então. As frequências abaixo vêm das {reais.length} questões oficiais do banco.</p></div>
      </div>

      <section className="cartao pad faixa" style={{ marginBottom: 16, borderColor: 'color-mix(in srgb, var(--latao) 40%, transparent)', background: 'var(--latao-claro)' }}>
        <div className="linha" style={{ flexWrap: 'nowrap', alignItems: 'flex-start', gap: 14 }}>
          <span className="icone-caixa" style={{ background: 'var(--superficie)' }}><CalendarClock size={20} /></span>
          <div><strong>Próximo concurso: banca Quadrix, edital ainda não publicado.</strong>
            <div className="pequeno" style={{ marginTop: 4 }}>A Quadrix organizou o último concurso efetivo (2022) e os processos seletivos de professor substituto de 2017, 2018 e 2021 — 5 das 6 provas deste curso são dela. O estilo de item, os textos com linhas numeradas e a correção com desconto devem se repetir. Quando o edital sair, confira cargos, número de itens e conteúdo.</div></div>
        </div>
      </section>

      <div className="grade g-2">
        <section className="cartao pad">
          <div className="cartao-titulo"><h3><ListChecks size={18} color="var(--latao)" />Estrutura da prova (Edital n.º 31/2022)</h3></div>
          <div className="rolavel-x">
            <table className="tabela">
              <thead><tr><th>Etapa</th><th>Conteúdo</th><th>Valor</th></tr></thead>
              <tbody>
                <tr><td>Objetiva · básicos</td><td>Português, informática, Direito Administrativo, DF</td><td className="numero">40 itens</td></tr>
                <tr><td>Objetiva · complementares</td><td>Legislação e temas pedagógicos</td><td className="numero">30 itens</td></tr>
                <tr><td>Objetiva · específicos</td><td>Conteúdo do cargo</td><td className="numero">50 itens</td></tr>
                <tr><td>Discursiva</td><td>Dissertação de 20 a 30 linhas sobre atualidades</td><td className="numero">30 pts</td></tr>
                <tr><td>Títulos</td><td>Pós-graduação e experiência</td><td className="suave">classificatória</td></tr>
              </tbody>
            </table>
          </div>
          <p className="mini suave" style={{ margin: '10px 0 0' }}>Objetiva e discursiva no mesmo dia, em 4 horas. Todos os itens são de julgamento: certo ou errado.</p>
        </section>

        <section className="cartao pad">
          <div className="cartao-titulo"><h3><Scale size={18} color="var(--latao)" />Como a objetiva é corrigida</h3></div>
          <ul className="pequeno" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
            <li>Item <strong>certo</strong> soma 1 ponto; item <strong>errado</strong> desconta 1 ponto; em branco vale zero. (Se a banca anula itens, o valor de cada item da área é recalculado.)</li>
            <li>Mínimos para não ser eliminado: <strong>10</strong> pontos em básicos, <strong>8</strong> em complementares, <strong>12</strong> em específicos e <strong>34</strong> no total.</li>
            <li>A discursiva só é corrigida para os mais bem classificados na objetiva, até o limite fixado no edital para cada cargo.</li>
          </ul>
          <div className="feedback neutro" style={{ marginTop: 12 }}><Gauge size={18} /><div className="corpo pequeno">Os simulados deste curso calculam a <strong>nota líquida</strong> da mesma forma e comparam com os mínimos quando você faz o formato oficial (120 itens). <Link to="/simulados/novo">Montar simulado</Link></div></div>
        </section>
      </div>

      <section className="cartao pad" style={{ marginTop: 16 }}>
        <div className="cartao-titulo"><h3><History size={18} color="var(--latao)" />O conteúdo muda de um concurso para outro?</h3></div>
        <p className="pequeno" style={{ marginTop: 0 }}>Pouco no núcleo, bastante na legislação. Comparando os editais de 2016 (Cespe), 2018, 2021 e 2022 (Quadrix):</p>
        <div className="lista">
          {MUDANCAS.map(m => (
            <div key={m.quando} className="lista-item" style={{ cursor: 'default', alignItems: 'flex-start' }}>
              <span className={`etiqueta ${m.tipo === 'estavel' ? 'ok' : m.tipo === 'novo' ? 'latao' : ''}`} style={{ flex: 'none', minWidth: 112, justifyContent: 'center', ...(m.tipo === 'alerta' ? { background: 'var(--erro-claro)', color: 'var(--erro)' } : {}) }}>{m.quando}</span>
              <span className="pequeno" style={{ lineHeight: 1.55 }}>{m.texto}</span>
            </div>
          ))}
        </div>
        <div className="feedback neutro" style={{ marginTop: 12 }}><AlertTriangle size={18} /><div className="corpo pequeno">Questões antigas sobre PNE, PDE, Resolução n.º 1/2012-CEDF e reforma do ensino médio continuam no banco porque treinam o estilo da banca, mas trazem uma <strong>nota de atualização</strong> no gabarito comentado.</div></div>
      </section>

      <div className="grade g-split" style={{ marginTop: 16 }}>
        <section className="cartao pad">
          <div className="cartao-titulo"><h3><BookMarked size={18} color="var(--latao)" />Assuntos que mais caíram</h3><span className="mini suave">itens oficiais, todas as provas</span></div>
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
                <div className="linha entre pequeno" style={{ marginBottom: 6 }}><strong>{d.nome}</strong><span className="mini suave">{d.n} itens · {pct(d.n / Math.max(1, reais.length))}</span></div>
                <Barra pct={d.n / maxDisc} tipo={i % 2 === 0 ? 'latao' : undefined} />
              </div>
            ))}
          </div>
          <hr className="separador" />
          <div className="pequeno"><Lightbulb size={15} style={{ verticalAlign: -2, color: 'var(--latao)' }} /> Nas provas do banco, <strong>{pct(certos / Math.max(1, validos))}</strong> dos itens válidos tinham gabarito <strong>Certo</strong>. Não há padrão a explorar: julgue pelo conteúdo.</div>
        </section>
      </div>

      <section className="cartao pad" style={{ marginTop: 16 }}>
        <div className="cartao-titulo"><h3><ScrollText size={18} color="var(--latao)" />Conteúdo programático do último edital</h3><span className="mini suave">Edital n.º 31/2022, resumido</span></div>
        <div className="grade g-3" style={{ alignItems: 'start' }}>
          {PROGRAMA.map(p => (
            <div key={p.area}>
              <div className="linha entre" style={{ marginBottom: 4 }}><strong>{p.area}</strong></div>
              <div className="mini suave" style={{ marginBottom: 6 }}>{p.nota}</div>
              {p.blocos.map(b => <Bloco key={b.titulo} titulo={b.titulo} itens={b.itens} />)}
            </div>
          ))}
        </div>
        <p className="mini suave" style={{ margin: '12px 0 0' }}>O texto integral do edital, com todos os subitens, está na <Link to="/biblioteca">Biblioteca</Link>.</p>
      </section>

      <section className="cartao pad" style={{ marginTop: 16 }}>
        <div className="cartao-titulo"><h3>Provas deste curso</h3><span className="mini suave">gabaritos oficiais definitivos</span></div>
        <div className="rolavel-x">
          <table className="tabela">
            <thead><tr><th>Prova</th><th>Itens</th><th>Anulados</th><th></th></tr></thead>
            <tbody>{provas.map(p => (
              <tr key={p.prova}><td>{p.prova}</td><td className="numero">{p.itens}</td><td className="numero">{p.anuladas}</td>
                <td><Link className="btn btn-fantasma btn-p" to={`/questoes?f=${codificarFiltro({ provas: [p.prova], origem: 'real' })}`}>Ver itens</Link></td></tr>
            ))}</tbody>
          </table>
        </div>
        <p className="mini suave" style={{ margin: '10px 0 0' }}>Cada item oficial tem duas questões inéditas no mesmo estilo e nível: uma certa e uma errada, com resolução comentada.</p>
      </section>
    </>
  );
}
