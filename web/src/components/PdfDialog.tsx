import { useState } from 'react';
import { Download, FileDown } from 'lucide-react';
import type { Questao, Texto } from '../../../shared/types.ts';
import { montarPdf, type OpcoesPdf } from '../../../shared/pdf.ts';
import { ordenar } from '../../../shared/generator.ts';
import { rng } from '../../../shared/rng.ts';
import { Modal } from './ui.tsx';
import { url } from '../backend.ts';
import { useCurso } from '../plataforma/configCurso.tsx';

async function paraDataUrl(url: string): Promise<string> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Não foi possível carregar ${url}`);
  const b = await r.blob();
  return await new Promise((ok, falha) => { const fr = new FileReader(); fr.onload = () => ok(fr.result as string); fr.onerror = falha; fr.readAsDataURL(b); });
}
async function paraBase64(url: string) { return (await paraDataUrl(url)).split(',')[1]; }

let pdfMakeCache: any = null;
async function carregarPdfMake() {
  if (pdfMakeCache) return pdfMakeCache;
  const pm: any = (await import('pdfmake/build/pdfmake')).default ?? (await import('pdfmake/build/pdfmake'));
  const vf: any = await import('pdfmake/build/vfs_fonts');
  const vfs = { ...(vf.default?.pdfMake?.vfs ?? vf.pdfMake?.vfs ?? vf.default ?? vf.vfs ?? {}) };
  vfs['DejaVuSans.ttf'] = await paraBase64(url('fonts/DejaVuSans.ttf'));
  vfs['DejaVuSans-Bold.ttf'] = await paraBase64(url('fonts/DejaVuSans-Bold.ttf'));
  const fonts = {
    Roboto: { normal: 'Roboto-Regular.ttf', bold: 'Roboto-Medium.ttf', italics: 'Roboto-Italic.ttf', bolditalics: 'Roboto-MediumItalic.ttf' },
    Simbolos: { normal: 'DejaVuSans.ttf', bold: 'DejaVuSans-Bold.ttf', italics: 'DejaVuSans.ttf', bolditalics: 'DejaVuSans-Bold.ttf' },
  };
  if (!vfs['Roboto-Regular.ttf']) throw new Error('Fontes do PDF não carregaram.');
  // passa fontes e sistema de arquivos explicitamente (createPdf(doc, layouts, fonts, vfs))
  pdfMakeCache = { criar: (def: unknown) => pm.createPdf(def, undefined, fonts, vfs) };
  return pdfMakeCache;
}

export async function baixarPdf(questoes: Questao[], textos: Record<string, Texto>, o: OpcoesPdf, nomeArquivo: string) {
  const pm = await carregarPdfMake();
  const imagens: Record<string, string> = {};
  const srcs = new Set<string>();
  for (const q of questoes) { q.figuras.forEach(f => srcs.add(f.src)); q.textos.forEach(t => textos[t]?.figuras.forEach(f => srcs.add(f.src))); }
  await Promise.all([...srcs].map(async s => { imagens[s] = await paraDataUrl(url(s)); }));
  const def = montarPdf(questoes, textos, o, imagens);
  await new Promise<void>((ok, falha) => {
    try { pm.criar(def).download(nomeArquivo, () => ok()); } catch (e) { falha(e); }
    setTimeout(ok, 6000);
  });
}

export function PdfDialog({ aberto, onFechar, questoes, textos, tituloPadrao }: { aberto: boolean; onFechar: () => void; questoes: Questao[]; textos: Record<string, Texto>; tituloPadrao: string }) {
  const [titulo, setTitulo] = useState(tituloPadrao);
  const [subtitulo, setSubtitulo] = useState('');
  const cfg = useCurso();
  const [instituicao, setInstituicao] = useState(cfg.instituicao);
  const [conteudo, setConteudo] = useState<OpcoesPdf['conteudo']>('ambos');
  const [explicacoes, setExplicacoes] = useState(true);
  const [identificar, setIdentificar] = useState(true);
  const [marcar, setMarcar] = useState(false);
  const [campoNome, setCampoNome] = useState(true);
  const [ordem, setOrdem] = useState<'atual' | 'agrupada' | 'prova' | 'aleatoria'>('atual');
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState('');
  const gerar = async () => {
    setGerando(true); setErro('');
    try {
      const qs = ordem === 'atual' ? questoes : ordenar(questoes, ordem, rng(Date.now() % 2 ** 31), cfg.prioridade);
      const slug = titulo.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '_').replace(/^_|_$/g, '').toLowerCase() || 'simulado';
      await baixarPdf(qs, textos, { titulo, subtitulo: subtitulo || undefined, instituicao, conteudo, explicacoes, identificarOrigem: identificar, marcarRespostas: marcar, campoNome, data: new Date().toLocaleDateString('pt-BR'),
        instrucoes: conteudo !== 'gabarito' ? 'Leia cada questão com atenção. Nas questões de múltipla escolha, marque uma única alternativa; nas de certo ou errado, julgue cada item.' : undefined }, `${slug}_${conteudo}.pdf`);
      onFechar();
    } catch (e: any) { setErro(e.message ?? 'Falha ao gerar o PDF.'); }
    finally { setGerando(false); }
  };
  const Chk = ({ v, set, children }: { v: boolean; set: (b: boolean) => void; children: string }) => (
    <label className="linha" style={{ gap: 8, cursor: 'pointer' }}><input type="checkbox" checked={v} onChange={e => set(e.target.checked)} /> <span className="pequeno">{children}</span></label>
  );
  return (
    <Modal titulo="Exportar PDF" aberto={aberto} onFechar={onFechar} rodape={<><button className="btn btn-fantasma" onClick={onFechar}>Cancelar</button><button className="btn btn-primario" onClick={gerar} disabled={gerando || !questoes.length}>{gerando ? 'Gerando…' : <><FileDown size={16} />Gerar PDF</>}</button></>}>
      <div className="coluna" style={{ gap: 14 }}>
        <div className="campo"><label htmlFor="pdf-t">Título</label><input id="pdf-t" className="entrada" value={titulo} maxLength={90} onChange={e => setTitulo(e.target.value)} /></div>
        <div className="grade g-2">
          <div className="campo"><label htmlFor="pdf-s">Subtítulo (opcional)</label><input id="pdf-s" className="entrada" value={subtitulo} maxLength={120} onChange={e => setSubtitulo(e.target.value)} /></div>
          <div className="campo"><label htmlFor="pdf-i">Cabeçalho</label><input id="pdf-i" className="entrada" value={instituicao} maxLength={90} onChange={e => setInstituicao(e.target.value)} /></div>
        </div>
        <div className="campo"><span className="rotulo">Conteúdo</span>
          <div className="chips">{([['prova', 'Só a prova'], ['gabarito', 'Só o gabarito'], ['ambos', 'Prova + gabarito']] as const).map(([v, r]) => <button key={v} type="button" className="chip" aria-pressed={conteudo === v} onClick={() => setConteudo(v)}>{r}</button>)}</div>
        </div>
        <div className="campo"><span className="rotulo">Ordem das questões</span>
          <div className="chips">{([['atual', 'Como está'], ['agrupada', 'Por matéria'], ['prova', 'Por prova/ano'], ['aleatoria', 'Aleatória']] as const).map(([v, r]) => <button key={v} type="button" className="chip" aria-pressed={ordem === v} onClick={() => setOrdem(v)}>{r}</button>)}</div>
          <span className="ajuda">Questões que usam o mesmo texto de apoio ficam sempre juntas.</span>
        </div>
        <div className="grade g-2">
          <Chk v={identificar} set={setIdentificar}>Identificar questões reais e inéditas</Chk>
          <Chk v={explicacoes} set={setExplicacoes}>Incluir resoluções no gabarito</Chk>
          <Chk v={marcar} set={setMarcar}>Marcar respostas na prova (versão do professor)</Chk>
          <Chk v={campoNome} set={setCampoNome}>Campo para nome e data</Chk>
        </div>
        <p className="mini suave" style={{ margin: 0 }}>{questoes.length} questões. Figuras, tabelas e textos de apoio são incluídos; textos de terceiros aparecem resumidos, com a referência da prova original.</p>
        {erro && <p className="pequeno" style={{ color: 'var(--erro)', margin: 0 }} role="alert">{erro}</p>}
      </div>
    </Modal>
  );
}

export function BotaoPdf({ onClick }: { onClick: () => void }) {
  return <button className="btn btn-sec" onClick={onClick}><Download size={16} />PDF</button>;
}
