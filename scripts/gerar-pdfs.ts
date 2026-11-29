// Gera os PDFs derivados do banco para a biblioteca: gabaritos por prova e provas simuladas (somente inéditas).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarDados, gerarPdf, imagensDe } from './pdf-node.ts';
import { montarPdf, type OpcoesPdf } from '../shared/pdf.ts';
import { gerarSimulado } from '../shared/generator.ts';
import { isSimulavel } from '../shared/types.ts';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destino = path.join(raiz, 'web/public/arquivos/gerados');
fs.mkdirSync(destino, { recursive: true });
const { questoes, textos } = carregarDados(raiz);
const manifesto: any[] = [];

async function salvar(nome: string, qs: typeof questoes, o: OpcoesPdf, meta: Record<string, unknown>) {
  const buf = await gerarPdf(montarPdf(qs, textos, o, imagensDe(raiz, qs, textos)));
  fs.writeFileSync(path.join(destino, nome), buf);
  manifesto.push({ arquivo: `gerados/${nome}`, ...meta });
  console.log('  ', nome, (buf.length / 1024).toFixed(0), 'KB');
}

// 1) gabaritos de cada prova original (oficial transcrito ou proposto)
const provas = [...new Set(questoes.map(q => q.prova))].sort();
for (const p of provas) {
  const orig = questoes.filter(q => q.prova === p && q.origem === 'real' && q.tipo !== 'red')
    .sort((a, b) => (a.disciplina === b.disciplina ? (a.numero ?? 0) - (b.numero ?? 0) : a.ano < 2019 ? (a.disciplina === 'MA' ? -1 : 1) : (a.disciplina === 'LP' ? -1 : 1)));
  const oficial = orig.some(q => q.gabaritoFonte === 'oficial');
  await salvar(`gabarito_${p}.pdf`, orig, {
    titulo: `Gabarito – ${p} (${oficial ? 'oficial, transcrito' : 'proposto pelo organizador'})`,
    subtitulo: oficial ? 'Transcrição do gabarito definitivo publicado pelo Colégio Militar Tiradentes.' : 'A banca não publicou gabarito oficial desta prova: respostas resolvidas e conferidas pelo organizador.',
    conteudo: 'gabarito', explicacoes: false, identificarOrigem: true, marcarRespostas: false, campoNome: false,
  }, { categoria: oficial ? 'gabaritos_transcritos' : 'gabaritos_propostos', prova: p, ano: Number(p.slice(2)), titulo: `Gabarito ${oficial ? 'transcrito' : 'proposto'} – prova ${p.slice(2)}` });
}

// 2) provas simuladas com questões inéditas, no formato do exame (15 + 15), sem repetir questões entre elas
const usadas = new Set<string>();
const formatoNovo = (seed: number) => ({ disciplina: { LP: 15, MA: 15 }, dificuldade: { 'Fácil': 8, 'Médio': 14, 'Difícil': 8 } });
for (let k = 1; k <= 6; k++) {
  const disponivel = questoes.filter(q => !usadas.has(q.id));
  const r = gerarSimulado(disponivel, { filtros: { origem: 'inedita', tipos: ['me', 'ce'] }, total: 30, cotas: formatoNovo(k), ordem: 'agrupada', seed: 1000 + k });
  if (!r.ok) throw new Error(`Simulado ${k}: ${r.erro} ${r.detalhes.join(' ')}`);
  r.ids.forEach(i => usadas.add(i));
  const qs = r.ids.map(i => questoes.find(q => q.id === i)!);
  if (!qs.every(isSimulavel)) throw new Error('questão inválida no simulado');
  const base: OpcoesPdf = {
    titulo: `Simulado ${k} – questões inéditas`, subtitulo: '15 questões de Língua Portuguesa e 15 de Matemática, no formato do Exame Intelectual do 6º ano.',
    instrucoes: 'Leia cada questão com atenção e marque uma única alternativa. Nas questões de certo ou errado, julgue cada item. Tempo sugerido: 3 horas.',
    conteudo: 'prova', explicacoes: false, identificarOrigem: true, marcarRespostas: false, campoNome: true,
  };
  const meta = { categoria: 'simulados', simulado: k, titulo: `Simulado ${k} (inéditas)` };
  await salvar(`simulado_${k}_prova.pdf`, qs, base, { ...meta, variante: 'prova' });
  await salvar(`simulado_${k}_gabarito.pdf`, qs, { ...base, conteudo: 'gabarito', explicacoes: true }, { ...meta, categoria: 'gabaritos_simulados', variante: 'gabarito' });
  await salvar(`simulado_${k}_completo.pdf`, qs, { ...base, conteudo: 'ambos', explicacoes: true, marcarRespostas: true, campoNome: false, titulo: `Simulado ${k} – versão comentada` }, { ...meta, variante: 'completo' });
}
fs.writeFileSync(path.join(destino, 'gerados.json'), JSON.stringify(manifesto, null, 1));
console.log('PDFs gerados:', manifesto.length);
