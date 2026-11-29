// Back-end da versão publicada: Firebase Authentication + Cloud Firestore.
// Implementa as mesmas operações da antiga API REST, reaproveitando as regras de `shared/` (correção, gerador, estatísticas).
import { initializeApp } from 'firebase/app';
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile,
  sendPasswordResetEmail, EmailAuthProvider, reauthenticateWithCredential, updatePassword, deleteUser, type User,
} from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc,
  writeBatch, query, orderBy, limit as limitar, serverTimestamp,
} from 'firebase/firestore';
import { firebaseConfig } from './firebase-config.ts';
import type { Questao, Resposta, Texto } from '../../shared/types.ts';
import { isSimulavel } from '../../shared/types.ts';
import { corrigir, respostaValida } from '../../shared/grading.ts';
import { gerarSimulado, MAX_QUESTOES, type ConfigSimulado } from '../../shared/generator.ts';
import { calcularEstatisticas, proximaRevisao, recomendar, type RegistroResposta } from '../../shared/stats.ts';

export class ErroApi extends Error {
  status: number; detalhes: string[]; dados: any;
  constructor(status: number, msg: string, detalhes: string[] = [], dados?: any) { super(msg); this.status = status; this.detalhes = detalhes; this.dados = dados; }
}

export const BASE = import.meta.env.BASE_URL;
export const url = (p: string) => BASE + p.replace(/^\//, '');

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });

// ------------------------------------------------------------------ curso ativo
// Cada curso tem seus dados estáticos e seu espaço de progresso no Firestore.
// O CMT (primeiro curso) guarda o progresso na raiz do usuário; os demais em usuarios/{uid}/cursos/{slug}.
export interface DestinoCurso { slug: string; dados: string; biblioteca: string; provas: string; progresso: 'raiz' | 'curso' }
let curso: DestinoCurso = { slug: 'cmt-6ano', dados: 'data/', biblioteca: 'arquivos/biblioteca.json', provas: 'arquivos/provas/', progresso: 'raiz' };
export const COLECOES = ['respostas', 'simulados', 'favoritos', 'anotacoes', 'revisao', 'salvos'];

/** Troca o curso ativo; descarta o banco e o cache de respostas do curso anterior. */
export function definirCurso(d: DestinoCurso) {
  if (d.slug === curso.slug) return;
  curso = d; banco = null; cache = null;
}
export const cursoAtivo = () => curso.slug;
/** Endereço de um PDF de prova do curso ativo. */
export const urlProvaCurso = (arquivo: string) => url(curso.provas + arquivo.split('/').pop());

// ------------------------------------------------------------------ dados estáticos
let banco: { questoes: Questao[]; textos: Record<string, Texto>; porId: Map<string, Questao> } | null = null;
async function carregarBanco() {
  if (banco) return banco;
  const pedido = curso.slug;
  const [q, t] = await Promise.all([fetch(url(curso.dados + 'questoes.json')).then(r => r.json()), fetch(url(curso.dados + 'textos.json')).then(r => r.json())]);
  const novo = { questoes: q, textos: t, porId: new Map((q as Questao[]).map(x => [x.id, x])) };
  if (pedido === curso.slug) banco = novo;
  return novo;
}

// ------------------------------------------------------------------ sessão
let usuarioAtual: User | null = null;
const prontoAuth = new Promise<void>(ok => onAuthStateChanged(auth, u => {
  if (u?.uid !== usuarioAtual?.uid) cache = null;
  usuarioAtual = u; ok();
}));
onAuthStateChanged(auth, u => { if (!u) window.dispatchEvent(new CustomEvent('sessao-expirada')); });
const perfilDe = (u: User) => ({ id: u.uid, usuario: u.email ?? '', nome: u.displayName || (u.email ?? '').split('@')[0] });
function exigir(): User { if (!usuarioAtual) throw new ErroApi(401, 'Faça login para continuar.'); return usuarioAtual; }
const escopo = (uid: string): string[] => (curso.progresso === 'raiz' ? ['usuarios', uid] : ['usuarios', uid, 'cursos', curso.slug]);
const col = (nome: string) => { const [a, ...r] = escopo(exigir().uid); return collection(db, a, ...r, nome); };
const docU = (nome: string, id: string) => { const [a, ...r] = escopo(exigir().uid); return doc(db, a, ...r, nome, id); };

const MSG_AUTH: Record<string, string> = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'Senha incorreta.', 'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/email-already-in-use': 'Já existe uma conta com esse e-mail.', 'auth/invalid-email': 'E-mail inválido.', 'auth/weak-password': 'A senha deve ter pelo menos 8 caracteres.',
  'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos.', 'auth/network-request-failed': 'Sem conexão com a internet.',
  'auth/requires-recent-login': 'Por segurança, saia e entre de novo antes de fazer isso.', 'auth/missing-password': 'Informe a senha.',
};
const traduzir = (e: any) => new ErroApi(e?.code === 'auth/too-many-requests' ? 429 : 400, MSG_AUTH[e?.code] ?? e?.message ?? 'Erro inesperado.');

// ------------------------------------------------------------------ cache das respostas (estatísticas sem releituras)
let cache: { respostas: (RegistroResposta & { id: string; resposta: string })[] } | null = null;
async function respostas() {
  if (cache) return cache.respostas;
  const s = await getDocs(query(col('respostas'), orderBy('em')));
  cache = { respostas: s.docs.map(d => { const x = d.data(); return { id: d.id, questao_id: x.q, correta: x.c, pontos: x.p, tempo_ms: x.t ?? null, criado_em: x.em, contexto: x.ctx, simulado_id: x.s ?? null, resposta: x.r }; }) };
  return cache.respostas;
}
const agoraIso = () => new Date().toISOString();

async function ultimoPorQuestao() {
  const m = new Map<string, boolean>();
  for (const r of await respostas()) m.set(r.questao_id, r.correta === 1);
  return m;
}
async function favoritos() { return (await getDocs(col('favoritos'))).docs.map(d => d.id); }

async function atualizarRevisao(batch: ReturnType<typeof writeBatch> | null, questao: string, correta: boolean, atual?: number | null) {
  let caixa = atual;
  if (caixa === undefined) { const s = await getDoc(docU('revisao', questao)); caixa = s.exists() ? s.data().caixa : null; }
  if (caixa == null && correta) return;
  const { caixa: nova, due } = proximaRevisao(caixa ?? null, correta);
  const dados = { caixa: nova, proxima: due, em: agoraIso() };
  if (batch) batch.set(docU('revisao', questao), dados); else await setDoc(docU('revisao', questao), dados);
}

// ------------------------------------------------------------------ simulados
function serializar(id: string, s: any, completo = false) {
  const base = {
    id, titulo: s.titulo, modo: s.modo, cronometro: !!s.cronometro, limiteMin: s.limiteMin ?? null, status: s.status,
    pontos: s.pontos ?? null, acertos: s.acertos ?? null, total: s.total, tempoMs: s.tempoMs ?? 0, criadoEm: s.criadoEm, finalizadoEm: s.finalizadoEm ?? null,
    config: JSON.parse(s.config),
  };
  return completo ? { ...base, questoes: s.questoes, estado: JSON.parse(s.estado) } : base;
}
const estadoVazio = () => JSON.stringify({ respostas: {}, marcadas: [], reveladas: [], atual: 0, tempos: {}, decorridoMs: 0 });

function validarConfig(c: any): ConfigSimulado {
  if (!c || typeof c !== 'object' || !Number.isInteger(c.total) || c.total < 1 || c.total > MAX_QUESTOES) throw new ErroApi(400, 'Informe uma quantidade entre 1 e ' + MAX_QUESTOES + '.');
  return c;
}

// ------------------------------------------------------------------ roteador
type Rota = [string, RegExp, (m: RegExpMatchArray, corpo: any) => Promise<any>];
const rotas: Rota[] = [
  ['GET', /^\/api\/auth\/eu$/, async () => { await prontoAuth; if (!usuarioAtual) throw new ErroApi(401, 'Não autenticado.'); return { usuario: perfilDe(usuarioAtual) }; }],
  ['POST', /^\/api\/auth\/cadastro$/, async (_m, c) => {
    const nome = String(c.nome ?? '').trim(); const email = String(c.email ?? '').trim(); const senha = String(c.senha ?? '');
    if (!nome) throw new ErroApi(400, 'Informe seu nome.');
    if (senha.length < 8) throw new ErroApi(400, 'A senha deve ter pelo menos 8 caracteres.');
    try {
      const r = await createUserWithEmailAndPassword(auth, email, senha);
      await updateProfile(r.user, { displayName: nome.slice(0, 60) });
      usuarioAtual = r.user; cache = { respostas: [] };
      await setDoc(doc(db, 'usuarios', r.user.uid), { nome: nome.slice(0, 60), criadoEm: serverTimestamp(), pref: { metaDiaria: 20, metaSemanalSimulados: 1 } });
      return { usuario: perfilDe(r.user) };
    } catch (e: any) { throw e instanceof ErroApi ? e : traduzir(e); }
  }],
  ['POST', /^\/api\/auth\/login$/, async (_m, c) => {
    try { const r = await signInWithEmailAndPassword(auth, String(c.email ?? '').trim(), String(c.senha ?? '')); usuarioAtual = r.user; cache = null; return { usuario: perfilDe(r.user) }; }
    catch (e) { throw traduzir(e); }
  }],
  ['POST', /^\/api\/auth\/recuperar$/, async (_m, c) => {
    try { await sendPasswordResetEmail(auth, String(c.email ?? '').trim()); return { ok: true }; } catch (e) { throw traduzir(e); }
  }],
  ['POST', /^\/api\/auth\/sair$/, async () => { await signOut(auth); cache = null; return { ok: true }; }],
  ['POST', /^\/api\/auth\/senha$/, async (_m, c) => {
    const u = exigir();
    if (String(c.nova ?? '').length < 8) throw new ErroApi(400, 'A nova senha deve ter pelo menos 8 caracteres.');
    try { await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email!, String(c.atual ?? ''))); await updatePassword(u, c.nova); return { ok: true }; }
    catch (e) { throw traduzir(e); }
  }],
  ['POST', /^\/api\/auth\/excluir$/, async (_m, c) => {
    const u = exigir();
    try { await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email!, String(c.senha ?? ''))); } catch (e) { throw traduzir(e); }
    // progresso de todos os cursos: o do CMT na raiz e o dos demais em cursos/{slug}
    const { CURSOS, disponivel } = await import('./plataforma/cursos.ts');
    const escopos = [['usuarios', u.uid], ...CURSOS.filter(c => disponivel(c) && c.slug !== 'cmt-6ano').map(c => ['usuarios', u.uid, 'cursos', c.slug])];
    for (const [a, ...r] of escopos) {
      for (const nome of COLECOES) {
        const docs = (await getDocs(collection(db, a, ...r, nome))).docs;
        for (let i = 0; i < docs.length; i += 400) { const b = writeBatch(db); docs.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); }
      }
    }
    await deleteDoc(doc(db, 'usuarios', u.uid));
    await deleteUser(u);
    return { ok: true };
  }],

  ['GET', /^\/api\/banco$/, async () => { const b = await carregarBanco(); return { questoes: b.questoes, textos: b.textos }; }],
  ['GET', /^\/api\/auditoria$/, async () => fetch(url(curso.dados + 'auditoria_estrutural.json')).then(r => r.json())],
  ['GET', /^\/api\/biblioteca$/, async () => {
    const m = await fetch(url(curso.biblioteca)).then(r => r.json());
    m.arquivos = m.arquivos.map((a: any) => ({ ...a, url: url(a.url.replace(/^\//, '')) }));
    return m;
  }],

  ['GET', /^\/api\/progresso$/, async () => {
    const [ult, fav, notas, rev] = await Promise.all([ultimoPorQuestao(), getDocs(query(col('favoritos'), orderBy('em', 'desc'))), getDocs(col('anotacoes')), getDocs(col('revisao'))]);
    const agora = agoraIso();
    return {
      ultimo: Object.fromEntries(ult), favoritos: fav.docs.map(d => d.id),
      anotacoes: Object.fromEntries(notas.docs.map(d => [d.id, d.data().texto])),
      revisaoPendentes: rev.docs.filter(d => d.data().proxima && d.data().proxima <= agora).length,
    };
  }],
  ['POST', /^\/api\/respostas$/, async (_m, c) => {
    const b = await carregarBanco(); const q = b.porId.get(c.questaoId);
    if (!q) throw new ErroApi(404, 'Questão não encontrada.');
    if (!isSimulavel(q)) throw new ErroApi(422, 'Esta questão não tem gabarito válido para correção.');
    if (!respostaValida(q, c.resposta) || c.resposta == null) throw new ErroApi(400, 'Resposta em formato inválido para esta questão.');
    const cr = corrigir(q, c.resposta as Resposta);
    if (!cr.respondida) throw new ErroApi(400, 'Responda a questão antes de enviar.');
    const reg = { q: q.id, r: JSON.stringify(c.resposta), c: cr.correta ? 1 : 0, p: cr.pontos, t: typeof c.tempoMs === 'number' ? Math.min(Math.round(c.tempoMs), 3_600_000) : null, ctx: c.contexto === 'revisao' ? 'revisao' : 'pratica', s: null, em: agoraIso() };
    const ref = await addDoc(col('respostas'), reg);
    await respostas();
    cache!.respostas.push({ id: ref.id, questao_id: reg.q, correta: reg.c, pontos: reg.p, tempo_ms: reg.t, criado_em: reg.em, contexto: reg.ctx as any, simulado_id: null, resposta: reg.r });
    await atualizarRevisao(null, q.id, cr.correta);
    return { correcao: cr, gabarito: q.gabarito };
  }],
  ['GET', /^\/api\/respostas\/([\w-]+)$/, async m => (await respostas()).filter(r => r.questao_id === m[1]).reverse().slice(0, 50)
    .map(r => ({ resposta: JSON.parse(r.resposta), correta: r.correta, pontos: r.pontos, tempo_ms: r.tempo_ms, contexto: r.contexto, simulado_id: r.simulado_id, criado_em: r.criado_em }))],
  ['PUT', /^\/api\/favoritos\/([\w-]+)$/, async m => { await setDoc(docU('favoritos', m[1]), { em: agoraIso() }); return { ok: true }; }],
  ['DELETE', /^\/api\/favoritos\/([\w-]+)$/, async m => { await deleteDoc(docU('favoritos', m[1])); return { ok: true }; }],
  ['PUT', /^\/api\/anotacoes\/([\w-]+)$/, async (m, c) => {
    const t = String(c.texto ?? '').slice(0, 4000);
    if (!t.trim()) await deleteDoc(docU('anotacoes', m[1])); else await setDoc(docU('anotacoes', m[1]), { texto: t, em: agoraIso() });
    return { ok: true };
  }],
  ['GET', /^\/api\/revisao$/, async () => {
    const rows = (await getDocs(col('revisao'))).docs.map(d => ({ questao_id: d.id, caixa: d.data().caixa, proxima: d.data().proxima ?? null, atualizado_em: d.data().em }))
      .sort((a, b) => String(a.proxima ?? '9').localeCompare(String(b.proxima ?? '9')));
    const agora = agoraIso();
    return { itens: rows, pendentes: rows.filter(r => r.proxima && r.proxima <= agora).map(r => r.questao_id) };
  }],

  ['POST', /^\/api\/simulados\/previa$/, async (_m, c) => {
    const b = await carregarBanco();
    return gerarSimulado(b.questoes, validarConfig(c), { ultimo: await ultimoPorQuestao(), favoritos: new Set(await favoritos()) });
  }],
  ['POST', /^\/api\/simulados$/, async (_m, c) => {
    const b = await carregarBanco();
    const titulo = String(c.titulo ?? '').trim().slice(0, 80) || 'Simulado';
    const g = gerarSimulado(b.questoes, validarConfig(c.config), { ultimo: await ultimoPorQuestao(), favoritos: new Set(await favoritos()) });
    if (!g.ok) throw new ErroApi(422, g.erro, g.detalhes, g);
    const s = {
      titulo, config: JSON.stringify({ ...c.config, permitirPausa: c.permitirPausa ?? true }), questoes: g.ids, modo: c.modo, cronometro: !!c.cronometro,
      limiteMin: c.cronometro && c.limiteMin ? Math.min(600, Math.max(1, Math.round(c.limiteMin))) : null, status: 'andamento', estado: estadoVazio(),
      total: g.ids.length, tempoMs: 0, criadoEm: agoraIso(), atualizadoEm: agoraIso(),
    };
    const ref = await addDoc(col('simulados'), s);
    return serializar(ref.id, s, true);
  }],
  ['GET', /^\/api\/simulados$/, async () => (await getDocs(query(col('simulados'), orderBy('criadoEm', 'desc'), limitar(200)))).docs.map(d => serializar(d.id, d.data()))],
  ['GET', /^\/api\/simulados\/([\w-]+)$/, async m => {
    const d = await getDoc(docU('simulados', m[1]));
    if (!d.exists()) throw new ErroApi(404, 'Simulado não encontrado.');
    const out: any = serializar(d.id, d.data(), true);
    if (d.data().status === 'finalizado') {
      out.correcoes = Object.fromEntries((await respostas()).filter(r => r.simulado_id === d.id).map(r => [r.questao_id, { correta: r.correta === 1, pontos: r.pontos }]));
    }
    return out;
  }],
  ['PUT', /^\/api\/simulados\/([\w-]+)\/estado$/, async (m, c) => {
    const d = await getDoc(docU('simulados', m[1]));
    if (!d.exists()) throw new ErroApi(404, 'Simulado não encontrado.');
    if (d.data().status !== 'andamento') throw new ErroApi(409, 'Este simulado já foi finalizado.');
    const ids = new Set(d.data().questoes as string[]);
    for (const k of Object.keys(c.respostas ?? {})) if (!ids.has(k)) throw new ErroApi(400, `Questão ${k} não pertence ao simulado.`);
    await updateDoc(docU('simulados', m[1]), { estado: JSON.stringify(c), tempoMs: Math.round(c.decorridoMs ?? 0), atualizadoEm: agoraIso() });
    return { ok: true };
  }],
  ['POST', /^\/api\/simulados\/([\w-]+)\/finalizar$/, async (m, c) => {
    const b = await carregarBanco();
    const ref = docU('simulados', m[1]); const d = await getDoc(ref);
    if (!d.exists()) throw new ErroApi(404, 'Simulado não encontrado.');
    const s = d.data();
    if (s.status === 'finalizado') return serializar(d.id, s);
    const estado = c?.estado ?? JSON.parse(s.estado);
    const revs = new Map((await getDocs(col('revisao'))).docs.map(x => [x.id, x.data().caixa as number]));
    const lote = writeBatch(db);
    let pontos = 0, acertos = 0; const novos: any[] = [];
    for (const id of s.questoes as string[]) {
      const q = b.porId.get(id); if (!q) continue;
      const r = (estado.respostas?.[id] ?? null) as Resposta;
      const valida = r !== null && respostaValida(q, r);
      const cr = valida ? corrigir(q, r) : { respondida: false, correta: false, pontos: 0 };
      pontos += cr.pontos; acertos += cr.correta ? 1 : 0;
      const reg = { q: id, r: JSON.stringify(valida ? r : null), c: cr.correta ? 1 : 0, p: cr.pontos, t: Math.round(estado.tempos?.[id] ?? 0) || null, ctx: 'simulado', s: d.id, em: agoraIso() };
      const rr = doc(col('respostas'));
      lote.set(rr, reg); novos.push({ id: rr.id, ...reg });
      await atualizarRevisao(lote, id, cr.correta, revs.get(id) ?? null);
    }
    const fim = { status: 'finalizado', estado: JSON.stringify(estado), pontos, acertos, tempoMs: Math.round(estado.decorridoMs ?? s.tempoMs ?? 0), finalizadoEm: agoraIso() };
    lote.update(ref, fim);
    await lote.commit();
    await respostas();
    for (const n of novos) cache!.respostas.push({ id: n.id, questao_id: n.q, correta: n.c, pontos: n.p, tempo_ms: n.t, criado_em: n.em, contexto: 'simulado', simulado_id: n.s, resposta: n.r });
    return serializar(d.id, { ...s, ...fim });
  }],
  ['POST', /^\/api\/simulados\/([\w-]+)\/refazer$/, async m => {
    const d = await getDoc(docU('simulados', m[1]));
    if (!d.exists()) throw new ErroApi(404, 'Simulado não encontrado.');
    const s = d.data();
    const todos = (await getDocs(col('simulados'))).docs.filter(x => JSON.stringify(x.data().questoes) === JSON.stringify(s.questoes)).length;
    const novo = { ...s, titulo: `${s.titulo.replace(/ \(tentativa \d+\)$/, '')} (tentativa ${todos + 1})`, status: 'andamento', estado: estadoVazio(), pontos: null, acertos: null, tempoMs: 0, criadoEm: agoraIso(), atualizadoEm: agoraIso(), finalizadoEm: null };
    const ref = await addDoc(col('simulados'), novo);
    return serializar(ref.id, novo, true);
  }],
  ['DELETE', /^\/api\/simulados\/([\w-]+)$/, async m => {
    const rs = (await respostas()).filter(r => r.simulado_id === m[1]);
    const lote = writeBatch(db);
    rs.forEach(r => lote.delete(docU('respostas', r.id)));
    lote.delete(docU('simulados', m[1]));
    await lote.commit();
    cache!.respostas = cache!.respostas.filter(r => r.simulado_id !== m[1]);
    return { ok: true };
  }],

  ['GET', /^\/api\/estatisticas$/, async () => {
    const b = await carregarBanco();
    const regs = await respostas();
    const est = calcularEstatisticas(regs, b.questoes);
    const agora = agoraIso();
    const pend = (await getDocs(col('revisao'))).docs.filter(d => d.data().proxima && d.data().proxima <= agora).length;
    const sims = (await getDocs(col('simulados'))).docs.filter(d => d.data().status === 'finalizado')
      .map(d => { const s = d.data(); return { id: d.id, titulo: s.titulo, pct: s.total ? s.pontos / s.total : 0, acertos: s.acertos, total: s.total, tempoMs: s.tempoMs, finalizadoEm: s.finalizadoEm, chave: JSON.stringify(s.questoes) }; })
      .sort((a, b2) => a.finalizadoEm.localeCompare(b2.finalizadoEm));
    const grupos = new Map<string, typeof sims>();
    for (const s of sims) { if (!grupos.has(s.chave)) grupos.set(s.chave, []); grupos.get(s.chave)!.push(s); }
    const comparacoes = [...grupos.values()].filter(g => g.length > 1).map(g => ({ titulo: g[0].titulo.replace(/ \(tentativa \d+\)$/, ''), tentativas: g.map(s => ({ id: s.id, pct: s.pct, finalizadoEm: s.finalizadoEm })) }));
    const simsOut = sims.map(({ chave, ...s }) => s);
    const ordenados = [...simsOut].sort((a, b2) => b2.pct - a.pct);
    return { ...est, revisaoPendentes: pend, recomendacoes: recomendar(est, b.questoes, pend), simulados: simsOut, melhores: ordenados.slice(0, 3), piores: ordenados.slice(-3).reverse(), comparacoes };
  }],
  ['GET', /^\/api\/atividade$/, async () => ({ respostas: [], simulados: (await getDocs(query(col('simulados'), orderBy('criadoEm', 'desc'), limitar(20)))).docs.map(d => ({ id: d.id, ...d.data() })) })],

  ['GET', /^\/api\/salvos$/, async () => (await getDocs(query(col('salvos'), orderBy('em', 'desc')))).docs.map(d => ({ id: d.id, nome: d.data().nome, tipo: d.data().tipo, dados: JSON.parse(d.data().dados), criado_em: d.data().em }))],
  ['POST', /^\/api\/salvos$/, async (_m, c) => {
    const nome = String(c.nome ?? '').trim().slice(0, 60);
    if (!nome || !['filtro', 'modelo'].includes(c.tipo)) throw new ErroApi(400, 'Dados inválidos.');
    const ref = await addDoc(col('salvos'), { nome, tipo: c.tipo, dados: JSON.stringify(c.dados ?? {}), em: agoraIso() });
    return { id: ref.id };
  }],
  ['DELETE', /^\/api\/salvos\/([\w-]+)$/, async m => { await deleteDoc(docU('salvos', m[1])); return { ok: true }; }],
  ['GET', /^\/api\/preferencias$/, async () => { const d = await getDoc(doc(db, 'usuarios', exigir().uid)); return d.data()?.pref ?? { metaDiaria: 20, metaSemanalSimulados: 1 }; }],
  ['PUT', /^\/api\/preferencias$/, async (_m, c) => {
    const pref = { metaDiaria: Math.max(0, Math.min(500, Math.round(Number(c.metaDiaria) || 0))), metaSemanalSimulados: Math.max(0, Math.min(50, Math.round(Number(c.metaSemanalSimulados) || 0))) };
    await setDoc(doc(db, 'usuarios', exigir().uid), { pref }, { merge: true });
    return pref;
  }],
];

export async function chamar(metodo: string, caminho: string, corpo?: any): Promise<any> {
  if (!caminho.startsWith('/api/auth/') && !caminho.startsWith('/api/banco') && !caminho.startsWith('/api/biblioteca') && !caminho.startsWith('/api/auditoria')) { await prontoAuth; exigir(); }
  for (const [m, rx, fn] of rotas) {
    if (m !== metodo) continue;
    const r = caminho.match(rx);
    if (r) {
      try { return await fn(r, corpo ?? {}); }
      catch (e: any) {
        if (e instanceof ErroApi) throw e;
        if (e?.code === 'permission-denied') throw new ErroApi(403, 'Acesso negado.');
        if (e?.code === 'unavailable') throw new ErroApi(0, 'Sem conexão com o servidor. Suas alterações serão enviadas quando a conexão voltar.');
        throw new ErroApi(500, e?.message ?? 'Erro inesperado.');
      }
    }
  }
  throw new ErroApi(404, 'Rota não encontrada.');
}

/** Exporta o histórico do usuário (gerado no navegador). */
export async function exportarHistorico(formato: 'csv' | 'json') {
  const b = await carregarBanco();
  const linhas = (await respostas()).map(r => { const q = b.porId.get(r.questao_id); return { criado_em: r.criado_em, questao_id: r.questao_id, origem: q?.origem, disciplina: q?.disciplina, assunto: q?.assunto, prova: q?.prova, contexto: r.contexto, simulado_id: r.simulado_id, resposta: r.resposta, gabarito: q ? JSON.stringify(q.gabarito) : '', correta: r.correta, pontos: r.pontos, tempo_ms: r.tempo_ms }; });
  let conteudo: string, tipo: string;
  if (formato === 'json') { conteudo = JSON.stringify(linhas, null, 1); tipo = 'application/json'; }
  else {
    const cols = Object.keys(linhas[0] ?? { criado_em: 1, questao_id: 1 });
    const esc = (v: unknown) => { const s = v == null ? '' : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    conteudo = '﻿' + [cols.join(';'), ...linhas.map(l => cols.map(c => esc((l as any)[c])).join(';'))].join('\r\n'); tipo = 'text/csv;charset=utf-8';
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  a.download = `historico.${formato}`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// Modo de teste automatizado: expõe a mesma camada que a interface usa (só age sobre os dados do usuário logado).
try { if (localStorage.getItem('sentinela-teste') === '1') (window as any).__sentinelaApi = chamar; } catch { /* sem armazenamento */ }
