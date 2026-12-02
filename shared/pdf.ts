// Monta a definição de documento (pdfmake) de uma prova/simulado. Usado no navegador e nos scripts de geração.
import type { Questao, Texto } from './types.ts';
import { DISCIPLINAS } from './types.ts';
import { gabaritoTexto } from './grading.ts';
import { segmentosMarcados } from './marcas.ts';

export interface OpcoesPdf {
  titulo: string;
  subtitulo?: string;
  instituicao?: string;
  instrucoes?: string;
  conteudo: 'prova' | 'gabarito' | 'ambos';
  explicacoes: boolean;
  identificarOrigem: boolean;
  /** Destaca a alternativa correta na própria prova (versão do professor). */
  marcarRespostas: boolean;
  campoNome: boolean;
  data?: string;
}

const COR = { tinta: '#1b2333', suave: '#5b6476', linha: '#d9d4c7', real: '#1f3a5f', inedita: '#8a6420', fundo: '#f6f3ec', certo: '#2f7d55' };

/** Caracteres ausentes na Roboto: são desenhados com a fonte de apoio (DejaVu Sans). */
export const FORA_ROBOTO = /[←-⇿∀-⋿■-◿☀-➿ʹϘ-ϡ]/;
const FORA_ROBOTO_G = new RegExp(`(${FORA_ROBOTO.source}+)`, 'g');

/** Divide o texto em trechos, trocando a fonte só onde a Roboto não tem o glifo. */
function fontes(s: string): string | any[] {
  if (!FORA_ROBOTO.test(s)) return s;
  return s.split(FORA_ROBOTO_G).filter(Boolean).map(p => (FORA_ROBOTO.test(p) ? { text: p, font: 'Simbolos' } : p));
}

/** Texto pronto para o pdfmake: destaques da prova (negrito, itálico, sublinhado) e fonte de apoio para símbolos. */
export function rico(s: string): string | any[] {
  const segs = s.includes('\n') ? null : segmentosMarcados(s);
  if (!segs || (segs.length === 1 && !segs[0].b && !segs[0].i && !segs[0].u)) return fontes(s);
  return segs.map(g => {
    const estilo = { ...(g.b && { bold: true }), ...(g.i && { italics: true }), ...(g.u && { decoration: 'underline' }) };
    const f = fontes(g.t);
    return Object.keys(estilo).length ? { text: f, ...estilo } : f;
  });
}

function paragrafos(texto: string, estilo?: Record<string, unknown>) {
  return texto.split('\n').filter(l => l.trim()).map(l => ({ text: rico(l), margin: [0, 0, 0, 3], ...estilo }));
}

function rotuloOrigem(q: Questao) {
  return q.origem === 'real'
    ? `REAL · ${q.prova}${q.numero ? ` · questão ${String(q.numero).padStart(2, '0')}` : ''}`
    : `INÉDITA · baseada em ${q.baseId}`;
}

function imagem(src: string, w: number, imagens: Record<string, string>, larguraMax = 460) {
  const data = imagens[src];
  if (!data) return { text: '[figura indisponível]', italics: true, color: COR.suave };
  return { image: data, width: Math.min(larguraMax, w * 0.48), alignment: 'center', margin: [0, 4, 0, 6] };
}

export function montarPdf(questoes: Questao[], textos: Record<string, Texto>, o: OpcoesPdf, imagens: Record<string, string>) {
  const conteudo: any[] = [];
  // ---------------------------------------------------------------- cabeçalho
  conteudo.push({
    stack: [
      { text: o.instituicao ?? 'Preparação para o Colégio Militar Tiradentes – 6º ano', fontSize: 9, color: COR.suave, characterSpacing: 0.5 },
      { text: o.titulo, fontSize: 18, bold: true, color: COR.tinta, margin: [0, 2, 0, 2] },
      o.subtitulo ? { text: o.subtitulo, fontSize: 10, color: COR.suave } : '',
      {
        columns: [
          { text: `${questoes.length} questões` + (o.data ? ` · ${o.data}` : ''), fontSize: 9, color: COR.suave },
          o.identificarOrigem ? { text: `Reais: ${questoes.filter(q => q.origem === 'real').length} · Inéditas: ${questoes.filter(q => q.origem === 'inedita').length}`, fontSize: 9, color: COR.suave, alignment: 'right' } : '',
        ], margin: [0, 6, 0, 0],
      },
    ],
    margin: [0, 0, 0, 8],
  });
  conteudo.push({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: 495, y2: 0, lineWidth: 1.2, lineColor: COR.tinta }], margin: [0, 0, 0, 8] });

  if (o.conteudo !== 'gabarito') {
    if (o.campoNome) conteudo.push({ columns: [{ text: 'Nome: ______________________________________________', fontSize: 10 }, { text: 'Data: ____/____/______', fontSize: 10, width: 140 }], margin: [0, 0, 0, 8] });
    if (o.instrucoes) conteudo.push({ text: o.instrucoes, fontSize: 9, color: COR.suave, margin: [0, 0, 0, 10] });

    const textoMostrado = new Map<string, number>();
    questoes.forEach((q, idx) => {
      const n = idx + 1;
      // textos de apoio (uma vez por sequência)
      for (const tid of q.textos) {
        const t = textos[tid]; if (!t) continue;
        if (textoMostrado.has(tid)) {
          if (textoMostrado.get(tid) !== n - 1 || q.textos.length > 1)
            conteudo.push({ text: `Texto de apoio: o mesmo apresentado antes da questão ${textoMostrado.get(tid)}.`, italics: true, fontSize: 8.5, color: COR.suave, margin: [0, 6, 0, 0] });
          continue;
        }
        textoMostrado.set(tid, n);
        const corpo: any[] = [];
        if (t.titulo) corpo.push({ text: t.titulo, bold: true, fontSize: 9.5, margin: [0, 0, 0, 3] });
        if (t.tipo === 'resumo') corpo.push({ text: 'Resumo (texto de terceiros não reproduzido):', italics: true, fontSize: 8.5, color: COR.suave });
        if (t.linhasNumeradas) {
          // como na prova: uma linha por linha do original, com o número ao lado (os itens citam "linha N")
          corpo.push({
            table: { widths: [16, '*'], body: t.conteudo.split('\n').map((l, i) => [{ text: String(i + 1), fontSize: 7, color: COR.suave, alignment: 'right' }, { text: rico(l), fontSize: 9.5 }]) },
            layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingTop: () => 0.4, paddingBottom: () => 0.4, paddingLeft: () => 2, paddingRight: () => 3 },
          });
        } else corpo.push(...paragrafos(t.conteudo, { fontSize: 9.5, lineHeight: 1.15 }));
        for (const f of t.figuras) corpo.push(imagem(f.src, f.w, imagens, 420));
        const nota = [t.credito, t.arquivo ? `Prova original: ${t.arquivo}${t.pagina ? `, p. ${t.pagina}` : ''}` : null].filter(Boolean).join(' · ');
        if (nota) corpo.push({ text: rico(nota), fontSize: 7.5, color: COR.suave, margin: [0, 2, 0, 0] });
        conteudo.push({ table: { widths: ['*'], body: [[{ stack: corpo, margin: [6, 5, 6, 5] }]] }, layout: { fillColor: () => COR.fundo, hLineColor: () => COR.linha, vLineColor: () => COR.linha }, margin: [0, 8, 0, 4] });
      }
      // cabeçalho da questão
      const cab: any = {
        columns: [
          { text: `Questão ${n}`, bold: true, fontSize: 11.5, color: COR.tinta, width: 'auto' },
          { text: `${DISCIPLINAS[q.disciplina]} · ${q.assunto}`, fontSize: 8, color: COR.suave, margin: [8, 3, 0, 0], width: '*' },
          o.identificarOrigem ? { text: rotuloOrigem(q), fontSize: 7.5, bold: true, color: q.origem === 'real' ? COR.real : COR.inedita, alignment: 'right', width: 'auto', margin: [0, 3, 0, 0] } : { text: '', width: 'auto' },
        ],
        margin: [0, 10, 0, 4], headlineLevel: 1,
      };
      conteudo.push(cab);
      conteudo.push(...paragrafos(q.enunciado, { fontSize: 10.5, lineHeight: 1.2 }));
      if (q.dependeOriginal && q.fonte) conteudo.push({ text: `Esta questão usa texto ou imagem disponível apenas na prova original: ${q.fonte.arquivo}${q.fonte.pagina ? `, p. ${q.fonte.pagina}` : ''}.`, fontSize: 8, italics: true, color: COR.suave, margin: [0, 0, 0, 3] });
      for (const f of q.figuras) conteudo.push(imagem(f.src, f.w, imagens));
      if (q.tipo === 'me') {
        conteudo.push({
          unbreakable: true,
          table: {
            widths: [18, '*'],
            body: q.alternativas.map(a => {
              const certa = o.marcarRespostas && a.letra === q.gabarito;
              return [
                { text: `${a.letra})`, bold: true, fontSize: 10.5, color: certa ? COR.certo : COR.tinta },
                { text: certa ? [rico(a.texto), { text: '  ✓', font: 'Simbolos' }].flat() : rico(a.texto), fontSize: 10.5, bold: certa, color: certa ? COR.certo : COR.tinta },
              ];
            }),
          },
          layout: 'noBorders', margin: [6, 2, 0, 4],
        });
      } else if (q.tipo === 'ce') {
        const g = Array.isArray(q.gabarito) ? q.gabarito : [];
        conteudo.push({
          table: {
            widths: [22, '*', 70],
            body: q.itens.map((it, i) => [
              { text: `${it.rotulo}.`, bold: true, fontSize: 10 },
              { text: rico(it.texto), fontSize: 10 },
              { text: o.marcarRespostas ? (g[i] === 'C' ? '(X) C  ( ) E' : '( ) C  (X) E') : '( ) C  ( ) E', fontSize: 9.5, alignment: 'right', color: o.marcarRespostas ? COR.certo : COR.tinta },
            ]),
          },
          layout: { hLineWidth: (i: number) => (i === 0 ? 0 : 0.4), vLineWidth: () => 0, hLineColor: () => COR.linha, paddingTop: () => 3, paddingBottom: () => 3 },
          margin: [6, 2, 0, 4],
        });
      }
      if (q.rodape) conteudo.push(...paragrafos(q.rodape, { fontSize: 8.5, color: COR.suave }));
      if (o.marcarRespostas && o.explicacoes && q.resolucao) conteudo.push({ text: [{ text: 'Resolução: ', bold: true }, rico(q.resolucao)].flat(), fontSize: 8.5, color: COR.suave, margin: [6, 0, 0, 4] });
    });
  }

  // ---------------------------------------------------------------- gabarito
  if (o.conteudo !== 'prova') {
    if (o.conteudo === 'ambos') conteudo.push({ text: '', pageBreak: 'before' });
    conteudo.push({ text: 'Gabarito', fontSize: 16, bold: true, margin: [0, 0, 0, 2] });
    conteudo.push({ text: o.titulo, fontSize: 9, color: COR.suave, margin: [0, 0, 0, 8] });
    const cab = [{ text: 'Nº', bold: true }, ...(o.identificarOrigem ? [{ text: 'Origem', bold: true }] : []), { text: 'Resposta', bold: true }, ...(o.explicacoes ? [{ text: 'Comentário', bold: true }] : [])];
    const corpo = [cab, ...questoes.map((q, i) => [
      { text: String(i + 1), bold: true },
      ...(o.identificarOrigem ? [{ text: rotuloOrigem(q), color: q.origem === 'real' ? COR.real : COR.inedita, fontSize: 7.5 }] : []),
      { text: gabaritoTexto(q) + (q.gabaritoFonte === 'proposto' ? ' *' : ''), bold: true },
      ...(o.explicacoes ? [{ text: q.resolucao ? rico(q.resolucao) : (q.origem === 'real' ? (q.gabaritoFonte === 'oficial' ? 'Gabarito oficial definitivo.' : 'Gabarito proposto (sem gabarito oficial publicado).') : ''), fontSize: 8 }] : []),
    ])];
    const widths = [22, ...(o.identificarOrigem ? [120] : []), 70, ...(o.explicacoes ? ['*'] : [])];
    if (!o.explicacoes && !o.identificarOrigem) widths[1] = '*';
    conteudo.push({ table: { headerRows: 1, widths, body: corpo }, fontSize: 9, layout: { fillColor: (r: number) => (r === 0 ? '#e9e4d8' : r % 2 ? null : '#faf8f3'), hLineColor: () => COR.linha, vLineColor: () => COR.linha } });
    if (questoes.some(q => q.gabaritoFonte === 'proposto')) conteudo.push({ text: '* Gabarito proposto pelo organizador: a banca não publicou gabarito oficial desta prova.', fontSize: 8, color: COR.suave, margin: [0, 6, 0, 0] });
  }

  return {
    pageSize: 'A4',
    pageMargins: [50, 46, 50, 50],
    info: { title: o.titulo, author: 'Sentinela · plataforma de estudos', subject: 'Simulado' },
    defaultStyle: { font: 'Roboto', fontSize: 10.5, color: COR.tinta },
    footer: (pagina: number, total: number) => ({
      columns: [
        { text: o.titulo, fontSize: 7.5, color: COR.suave, margin: [50, 0, 0, 0] },
        { text: `Página ${pagina} de ${total}`, fontSize: 7.5, color: COR.suave, alignment: 'right', margin: [0, 0, 50, 0] },
      ],
      margin: [0, 18, 0, 0],
    }),
    pageBreakBefore: (no: any, seguintes: any[]) => no.headlineLevel === 1 && seguintes.length < 2,
    content: conteudo,
  };
}
