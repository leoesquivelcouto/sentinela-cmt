// Teste de ponta a ponta da versão publicada (GitHub Pages + Firebase): serve o build localmente, abre o navegador
// (Edge/Chrome instalados) e percorre os fluxos reais com contas de teste, que são excluídas no final.
// Uso: npm run build && npm run test:e2e
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cmt-e2e-'));
const PORTA = 4173;
const REMOTO = process.env.E2E_URL?.replace(/\/$/, '');
const BASE = REMOTO ?? `http://localhost:${PORTA}/sentinela-cmt`;
const CMT = BASE + '/cursos/cmt-6ano';
const SEEDF = BASE + '/cursos/seedf-pedagogia';
const PRF = BASE + '/cursos/prf-agente-administrativo';
const CLDF = BASE + '/cursos/cldf-policial-legislativo';
const { firebaseConfig } = await import('../../web/src/firebase-config.ts');
const carimbo = Date.now().toString(36);
const EMAIL_A = `e2e.a.${carimbo}@example.com`, EMAIL_B = `e2e.b.${carimbo}@example.com`, SENHA = 'senha-e2e-local';
const api = (pg, metodo, url, corpo) => pg.evaluate(([m, u, c]) => window.__sentinelaApi(m, u, c), [metodo, url, corpo]);
async function tokenRest(email) {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${firebaseConfig.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: SENHA, returnSecureToken: true }) });
  return r.json();
}
const capturas = path.join(raiz, 'tests/e2e/capturas');
fs.mkdirSync(capturas, { recursive: true });

const resultados = [];
async function passo(nome, fn) {
  const t0 = Date.now();
  try { await fn(); resultados.push({ nome, ok: true, ms: Date.now() - t0 }); console.log(`  ✔ ${nome}`); }
  catch (e) { resultados.push({ nome, ok: false, erro: e.message }); console.log(`  ✘ ${nome}\n      ${e.message.split('\n')[0]}`); }
}
const esperar = (c, m) => { if (!c) throw new Error(m); };

let servidor = null;
if (!REMOTO) {
servidor = spawn(process.execPath, [path.join(raiz, 'node_modules/vite/bin/vite.js'), 'preview', '--config', 'web/vite.config.ts', '--port', String(PORTA), '--strictPort'], { cwd: raiz, stdio: ['ignore', 'pipe', 'pipe'] });
let logs = '';
servidor.stdout.on('data', d => (logs += d)); servidor.stderr.on('data', d => (logs += d));
for (let i = 0; i < 80 && !logs.includes('Local'); i++) await new Promise(r => setTimeout(r, 200));
if (!logs.includes('Local')) { console.error(logs); process.exit(1); }

}

process.on('unhandledRejection', () => {});
const canal = process.env.NAVEGADOR ?? 'msedge';
const nav = await chromium.launch({ channel: canal, headless: process.env.VISIVEL !== '1' });
const ctx = await nav.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true, locale: 'pt-BR' });
await ctx.addInitScript(() => { try { localStorage.setItem('sentinela-teste', '1'); } catch {} });
const p = await ctx.newPage();
const errosConsole = [];
p.on('console', m => { if (m.type() === 'error' && !/401|Não autenticado|Faça login/.test(m.text()) && !(REMOTO && /status of 404/.test(m.text()))) errosConsole.push(m.text()); });
p.on('pageerror', e => errosConsole.push(e.message));
p.on('response', r => { if (r.status() >= 400 && !r.url().includes('googleapis.com') && !(REMOTO && r.status() === 404 && r.request().resourceType() === 'document')) errosConsole.push(`${r.status()} ${r.url()}`); });

try {
  await passo('cadastro cria conta e abre o catálogo de cursos', async () => {
    await p.goto(BASE + '/');
    await p.getByRole('button', { name: /Criar conta/ }).click();
    await p.getByLabel('Nome').fill('Estudante E2E');
    await p.getByLabel('E-mail').fill(EMAIL_A);
    await p.getByLabel('Senha').fill(SENHA);
    await p.getByRole('button', { name: 'Criar conta', exact: true }).click();
    await p.getByRole('heading', { name: /O que você quer/ }).waitFor();
    esperar(await p.getByText('1.260').first().isVisible(), 'curso do CMT não aparece em destaque no catálogo');
    await p.screenshot({ path: path.join(capturas, '00-catalogo.png') });
  });

  await passo('catálogo: busca, áreas, páginas de todos os cursos e endereços antigos', async () => {
    const cursos = await p.$$eval('a.curso-card', as => [...new Set(as.map(a => a.getAttribute('href')))]);
    esperar(cursos.length >= 20, `poucos cursos no catálogo (${cursos.length})`);
    await p.getByLabel('Buscar cursos').fill('enfermagem');
    await p.waitForTimeout(300);
    esperar(await p.locator('.grade-cursos a.curso-card').count() === 1, 'busca por "enfermagem" não isolou o curso');
    await p.getByLabel('Buscar cursos').fill('');
    await p.getByRole('button', { name: /Direito/ }).click();
    await p.waitForURL(/area=direito/);
    esperar(await p.locator('.grade-cursos a.curso-card').count() === 3, 'filtro por área incorreto');
    // cada curso tem página própria; os sem conteúdo mostram o ambiente vazio
    for (const href of cursos) {
      await p.goto(new URL(BASE).origin + href);
      if (href.endsWith('/cmt-6ano') || href.endsWith('/seedf-pedagogia') || href.endsWith('/prf-agente-administrativo') || href.endsWith('/cldf-policial-legislativo')) continue;
      await p.getByText('Este curso ainda não tem conteúdo publicado').waitFor();
      esperar(await p.locator('.modulo-vazio').count() === 5, `módulos ausentes em ${href}`);
    }
    await p.goto(BASE + '/cursos/curso-que-nao-existe');
    await p.getByText('Curso não encontrado').waitFor();
    await p.goto(BASE + '/questoes?x=1');
    await p.waitForURL(/\/cursos\/cmt-6ano\/questoes\?x=1$/);
    await p.goto(BASE + '/');
    await p.locator('a.destaque-curso').first().click();
    await p.waitForURL(/\/cursos\/cmt-6ano$/);
    await p.getByRole('heading', { name: /Estudante/ }).waitFor();
    esperar(await p.getByText('1.260').first().isVisible(), 'total de questões não aparece no painel do curso');
    await p.screenshot({ path: path.join(capturas, '01-painel.png') });
    await p.getByRole('link', { name: 'Todos os cursos' }).click();
    await p.waitForURL(u => new URL(u).pathname.replace(/\/$/, '').endsWith('/sentinela-cmt'));
    await p.getByText('Vistos recentemente').waitFor();
  });

  await passo('banco: filtros combinados e pesquisa textual', async () => {
    await p.goto(CMT + '/questoes');
    await p.getByRole('button', { name: 'Matemática', exact: true }).first().click();
    await p.getByRole('button', { name: 'Reais', exact: true }).click();
    await p.getByText(/210 questões/).waitFor();
    await p.getByLabel('Pesquisar questões').fill('dízima');
    await p.waitForTimeout(500);
    const n = Number((await p.getByText(/\d+ quest(ão|ões)$/).first().textContent()).match(/\d+/)[0]);
    esperar(n > 0 && n < 20, `pesquisa por "dízima" retornou ${n}`);
    await p.screenshot({ path: path.join(capturas, '02-banco.png') });
  });

  let errada = '';
  await passo('prática: acerto e erro com correção imediata e caderno de erros', async () => {
    await p.goto(CMT + '/questoes/PS2026-MA-27');
    await p.locator('.alternativas').waitFor();
    await p.keyboard.press('5'); await p.keyboard.press('Enter');
    await p.getByText('Resposta correta!').waitFor();
    await p.goto(CMT + '/questoes/PS2022-MA-18');
    await p.locator('.alternativas').waitFor();
    await p.keyboard.press('1'); await p.keyboard.press('Enter');
    await p.getByText('Resposta incorreta.').waitFor();
    errada = 'PS2022-MA-18';
    await p.goto(CMT + '/revisao');
    await p.getByRole('button', { name: /No caderno \(1\)/ }).click();
    esperar(await p.getByText(/Frações/).first().isVisible(), 'questão errada não entrou no caderno');
  });

  await passo('favoritar e listar favoritas', async () => {
    await p.goto(CMT + '/questoes/PS2019-LP-01-N1');
    await p.getByRole('button', { name: 'Favoritar' }).click();
    await p.getByText('Adicionada aos favoritos').waitFor();
    await p.goto(CMT + '/favoritas');
    await p.getByText('PS2019-LP-01-N1').waitFor();
  });

  await passo('simulado: composição impossível é informada antes de criar', async () => {
    await p.goto(CMT + '/simulados/novo');
    await p.getByRole('button', { name: 'Só reais' }).click();
    await p.getByRole('button', { name: '2013', exact: true }).click();
    await p.getByLabel('Questões de Português').fill('25');
    await p.getByText(/Não há questões suficientes|apenas \d+ questões/).first().waitFor();
    esperar(await p.getByRole('button', { name: /Começar simulado/ }).isDisabled(), 'botão deveria estar desabilitado');
  });

  let simId = '';
  await passo('simulado no formato oficial: criação com 15+15 reais', async () => {
    await p.goto(CMT + '/simulados/novo');
    await p.getByRole('button', { name: /Prova no formato oficial/ }).click();
    await p.getByText('Composição possível.').waitFor();
    await p.getByRole('button', { name: /Começar simulado/ }).click();
    await p.waitForURL(/\/simulados\/(?!novo)[\w-]+$/);
    simId = p.url().split('/').pop();
    await p.getByText('0 de 30 respondidas').waitFor();
    const s = await api(p, 'GET', `/api/simulados/${simId}`);
    esperar(s.questoes.length === 30 && new Set(s.questoes).size === 30, 'quantidade/duplicatas');
    const disc = s.questoes.map(id => id.split('-')[1]);
    esperar(disc.filter(d => d === 'LP').length === 15 && disc.filter(d => d === 'MA').length === 15, 'distribuição por matéria incorreta');
    esperar(s.questoes.every(id => !/-N\d$/.test(id)), 'havia inédita num simulado só de reais');
  });

  await passo('resolução: responder, marcar, salvar automaticamente e retomar após recarregar', async () => {
    // as questões do simulado são sorteadas: podem ser de múltipla escolha ou de certo/errado
    const responder = async (i) => { await p.locator('.alt, .item-ce').first().waitFor(); if (await p.locator('.item-ce').count()) await p.locator('.item-ce .ce-btn').first().click(); else await p.locator('.alt').nth(i).click(); };
    await responder(0);
    await p.getByRole('button', { name: /Marcar/ }).click();
    await p.getByRole('button', { name: /Próxima/ }).click();
    await responder(1);
    await p.getByText(/2 de 30 respondidas/).waitFor();
    await p.getByText('Progresso salvo').waitFor({ timeout: 8000 });
    await p.waitForTimeout(1500);
    await p.reload();
    await p.getByText(/2 de 30 respondidas/).waitFor();
    esperar(await p.locator('.mapa button.marc').count() === 1, 'marcação não foi restaurada');
    esperar(await p.locator('.mapa button.atual').textContent() === '2', 'posição não foi restaurada');
    await p.screenshot({ path: path.join(capturas, '03-resolucao.png') });
  });

  await passo('pausar oculta a questão e retomar continua', async () => {
    await p.getByRole('button', { name: 'Pausar' }).click();
    await p.getByText('Simulado pausado').waitFor();
    esperar(await p.locator('.alternativas, .itens-ce').count() === 0, 'questão visível durante a pausa');
    await p.getByRole('button', { name: 'Retomar' }).first().click();
    await p.locator('.alternativas, .itens-ce').first().waitFor();
  });

  await passo('finalizar exige confirmação e apura o resultado', async () => {
    await p.getByRole('button', { name: /Finalizar simulado/ }).click();
    await p.getByText(/28 questões em branco/).waitFor();
    await p.getByRole('button', { name: /Finalizar e ver resultado/ }).click();
    await p.getByText(/de 30 certas/).waitFor();
    const s = await api(p, 'GET', `/api/simulados/${simId}`);
    esperar(s.status === 'finalizado' && Object.keys(s.correcoes).length === 30, 'apuração incompleta');
    const certas = Object.values(s.correcoes).filter(c => c.correta).length;
    esperar(certas === s.acertos && certas <= 2, `acertos inconsistentes (${certas} x ${s.acertos})`);
    await p.screenshot({ path: path.join(capturas, '04-resultado.png') });
  });

  await passo('PDF: prova + gabarito gerado no navegador', async () => {
    await p.getByRole('button', { name: 'PDF' }).click();
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.getByRole('button', { name: /Gerar PDF/ }).click()]);
    const destino = path.join(tmp, 'simulado.pdf');
    await dl.saveAs(destino);
    const buf = fs.readFileSync(destino);
    esperar(buf.subarray(0, 4).toString() === '%PDF' && buf.length > 20000, `PDF inválido (${buf.length} bytes)`);
    fs.copyFileSync(destino, path.join(capturas, 'simulado-gerado.pdf'));
  });

  await passo('modo estudo com correção imediata', async () => {
    await p.goto(CMT + '/simulados/novo');
    await p.getByRole('button', { name: /Treino rápido/ }).click();
    await p.getByText('Composição possível.').waitFor();
    await p.getByRole('button', { name: /Começar simulado/ }).click();
    await p.waitForURL(/\/simulados\/(?!novo)[\w-]+$/);
    await p.locator('.alt, .item-ce').first().waitFor();
    if (await p.locator('.item-ce').count()) {
      for (const b of await p.locator('.item-ce .ce-btn:first-child').all()) await b.click();
    } else {
      await p.locator('.alt').first().click();
    }
    await p.locator('.feedback').first().waitFor();
    esperar(await p.locator('.alt:disabled, .ce-btn:disabled').count() > 0, 'resposta deveria travar após a correção');
  });

  await passo('biblioteca: listar, visualizar e baixar arquivos', async () => {
    await p.goto(CMT + '/biblioteca');
    await p.getByText('Provas por ano').waitFor();
    const r = await p.request.get(BASE + '/arquivos/provas/Prova_6ano_PS2019.pdf');
    esperar(r.status() === 200 && (r.headers()['content-type'] ?? '').includes('pdf'), 'download da prova falhou');
    const m = await api(p, 'GET', '/api/biblioteca');
    let falhas = 0;
    for (const a of m.arquivos) { const rr = await p.request.head(new URL(BASE).origin + a.url); if (rr.status() !== 200) falhas++; }
    esperar(falhas === 0, `${falhas} arquivos da biblioteca não abrem`);
    await p.getByRole('button', { name: 'Ver' }).first().click();
    await p.locator('iframe').waitFor();
  });

  await passo('desempenho reflete as respostas registradas', async () => {
    await p.goto(CMT + '/desempenho');
    await p.getByText('Aproveitamento geral').waitFor();
    const e = await api(p, 'GET', '/api/estatisticas');
    esperar(e.tentativas >= 32, `tentativas ${e.tentativas}`);
  });

  await passo('busca global (Ctrl+K)', async () => {
    await p.keyboard.press('Control+k');
    await p.getByLabel('Buscar').fill('PS2016-LP-22');
    await p.locator('.paleta-item').first().waitFor();
    await p.keyboard.press('Enter');
    await p.waitForURL(/PS2016-LP-22/);
    await p.getByText(/alternativas/i).first().waitFor();
  });

  // ---------------------------------------------------------------- curso SEEDF
  await passo('SEEDF: curso abre com banco próprio, progresso separado e página "O que cai"', async () => {
    await p.goto(SEEDF + '/');
    await p.locator('.heroi').waitFor({ timeout: 30000 });
    const b = await api(p, 'GET', '/api/banco');
    esperar(b.questoes.length === 1980 && b.questoes.every(q => q.id.startsWith('SE')), `banco SEEDF com ${b.questoes.length} questões`);
    const pr = await api(p, 'GET', '/api/progresso');
    esperar(Object.keys(pr.ultimo).every(id => id.startsWith('SE')), 'progresso do CMT apareceu no curso SEEDF');
    await p.getByRole('link', { name: 'O que cai' }).first().click();
    await p.getByRole('heading', { name: /O que cai na prova da SEEDF/ }).waitFor();
    await p.getByText(/Assuntos que mais caíram/).waitFor();
    await p.screenshot({ path: path.join(capturas, '07-seedf-edital.png') });
  });

  await passo('SEEDF: texto com linhas numeradas e resposta certo/errado registrada só neste curso', async () => {
    await p.goto(SEEDF + '/questoes/SE22A-008');
    await p.locator('.linhas-numeradas li').nth(17).waitFor();
    await p.locator('.item-ce .ce-btn').first().click();
    await p.getByRole('button', { name: /Responder/ }).first().click();
    await p.locator('.feedback').first().waitFor();
    await p.screenshot({ path: path.join(capturas, '08-seedf-questao.png') });
    const pr = await api(p, 'GET', '/api/progresso');
    esperar('SE22A-008' in pr.ultimo, 'resposta não registrada no curso SEEDF');
    await p.goto(CMT + '/');
    await p.locator('.heroi').waitFor({ timeout: 30000 });
    const prCmt = await api(p, 'GET', '/api/progresso');
    esperar(!('SE22A-008' in prCmt.ultimo) && 'PS2022-MA-18' in prCmt.ultimo, 'progresso dos cursos misturado');
  });

  await passo('SEEDF: simulado no formato oficial (40 + 30 + 50) com nota líquida', async () => {
    await p.goto(SEEDF + '/simulados/novo');
    await p.getByRole('button', { name: /Prova no formato oficial/ }).click();
    await p.getByText('Composição possível.').waitFor();
    await p.getByRole('button', { name: /Começar simulado/ }).click();
    await p.waitForURL(/\/simulados\/(?!novo)[\w-]+$/);
    const id = p.url().split('/').pop();
    await p.getByText('0 de 120 respondidas').waitFor();
    const s = await api(p, 'GET', `/api/simulados/${id}`);
    const b = await api(p, 'GET', '/api/banco');
    const area = new Map(b.questoes.map(q => [q.id, q.subassunto]));
    const n = a => s.questoes.filter(q => area.get(q) === a).length;
    esperar(s.questoes.length === 120 && n('Conhecimentos básicos') === 40 && n('Conhecimentos complementares') === 30 && n('Conhecimentos específicos') === 50, 'composição por área incorreta');
    esperar(s.questoes.every(q => !/-N\d$/.test(q)), 'inédita num simulado só de reais');
    await p.locator('.item-ce .ce-btn').first().click();
    await p.getByRole('button', { name: /Próxima/ }).click();
    await p.locator('.item-ce .ce-btn').nth(1).click();
    await p.getByText(/2 de 120 respondidas/).waitFor();
    await p.getByRole('button', { name: /Finalizar simulado/ }).click();
    await p.getByText(/itens em branco valem zero/).waitFor();
    await p.getByRole('button', { name: /Finalizar e ver resultado/ }).click();
    await p.getByRole('heading', { name: 'Nota líquida' }).waitFor();
    await p.getByText(/Mínimos do Edital/).waitFor();
    await p.screenshot({ path: path.join(capturas, '09-seedf-resultado.png'), fullPage: true });
  });

  await passo('SEEDF: biblioteca com provas, gabaritos e editais', async () => {
    await p.goto(SEEDF + '/biblioteca');
    await p.getByText('Provas anteriores').waitFor();
    const m = await api(p, 'GET', '/api/biblioteca');
    esperar(m.arquivos.length === 21, `${m.arquivos.length} arquivos`);
    let falhas = 0;
    for (const a of m.arquivos) { const rr = await p.request.head(new URL(BASE).origin + a.url); if (rr.status() !== 200) falhas++; }
    esperar(falhas === 0, `${falhas} arquivos da biblioteca SEEDF não abrem`);
  });

  // ---------------------------------------------------------------- curso PRF · Agente Administrativo
  await passo('PRF: curso abre com banco próprio, progresso separado e página "O que cai"', async () => {
    await p.goto(PRF + '/');
    await p.locator('.heroi').waitFor({ timeout: 30000 });
    const b = await api(p, 'GET', '/api/banco');
    esperar(b.questoes.length === 720 && b.questoes.every(q => q.id.startsWith('PRF')), `banco PRF com ${b.questoes.length} questões`);
    esperar(b.questoes.filter(q => q.tipo === 'me').length === 360 && b.questoes.filter(q => q.tipo === 'ce').length === 360, 'formatos do banco PRF');
    const pr = await api(p, 'GET', '/api/progresso');
    esperar(Object.keys(pr.ultimo).length === 0, 'progresso de outro curso apareceu no curso PRF');
    await p.getByRole('link', { name: 'O que cai' }).first().click();
    await p.getByRole('heading', { name: /O que cai na prova da PRF/ }).waitFor();
    await p.getByText(/Assuntos que mais caíram/).waitFor();
    await p.screenshot({ path: path.join(capturas, '10-prf-edital.png') });
  });

  await passo('PRF: questão de múltipla escolha com figura e item de certo ou errado', async () => {
    await p.goto(PRF + '/questoes/PRF14A-019');
    await p.locator('.alternativas').waitFor();
    esperar(await p.locator('.alt').count() === 5, 'questão da Funcab sem 5 alternativas');
    const img = p.locator('img[src*="prf-agente-administrativo"]').first();
    await img.waitFor();
    const carregou = await img.evaluate(i => i.complete && i.naturalWidth > 0 ? true : new Promise(ok => { i.addEventListener('load', () => ok(i.naturalWidth > 0)); i.addEventListener('error', () => ok(false)); setTimeout(() => ok(false), 15000); }));
    esperar(carregou, 'figura da questão não carregou');
    await p.locator('.alt').first().click();
    await p.getByRole('button', { name: /Responder/ }).first().click();
    await p.locator('.feedback').first().waitFor();
    await p.screenshot({ path: path.join(capturas, '11-prf-questao.png') });
    await p.goto(PRF + '/questoes/PRF12C-001');
    await p.locator('.item-ce .ce-btn').first().click();
    await p.getByRole('button', { name: /Responder/ }).first().click();
    await p.locator('.feedback').first().waitFor();
    const pr = await api(p, 'GET', '/api/progresso');
    esperar('PRF14A-019' in pr.ultimo && 'PRF12C-001' in pr.ultimo, 'respostas não registradas no curso PRF');
  });

  await passo('PRF: simulado no formato Funcab (60 questões) com pontuação por pesos', async () => {
    await p.goto(PRF + '/simulados/novo');
    await p.getByRole('button', { name: /Formato Funcab \(2014\)/ }).click();
    await p.getByText('Composição possível.').waitFor();
    await p.getByRole('button', { name: /Começar simulado/ }).click();
    await p.waitForURL(/\/simulados\/(?!novo)[\w-]+$/);
    const id = p.url().split('/').pop();
    await p.getByText('0 de 60 respondidas').waitFor();
    const s = await api(p, 'GET', `/api/simulados/${id}`);
    const b = await api(p, 'GET', '/api/banco');
    const por = new Map(b.questoes.map(q => [q.id, q]));
    const sel = s.questoes.map(q => por.get(q));
    esperar(sel.length === 60 && sel.every(q => q.tipo === 'me' && q.origem === 'real'), 'simulado Funcab com questões fora do formato');
    esperar(sel.filter(q => q.disciplina === 'LP').length === 12 && sel.filter(q => q.disciplina === 'ARQ').length === 6, 'composição por matéria incorreta');
    await p.locator('.alt').first().click();
    await p.getByRole('button', { name: /Próxima/ }).click();
    await p.locator('.alt').nth(1).click();
    await p.getByText(/2 de 60 respondidas/).waitFor();
    await p.getByRole('button', { name: /Finalizar simulado/ }).click();
    await p.getByText(/questões em branco contarão como erradas/).waitFor();
    await p.getByRole('button', { name: /Finalizar e ver resultado/ }).click();
    await p.getByRole('heading', { name: 'Pontuação ponderada' }).waitFor();
    await p.getByText(/(Abaixo|Acima) do mínimo de 30/).first().waitFor();
    esperar(await p.getByRole('heading', { name: 'Nota líquida' }).count() === 0, 'nota líquida exibida num simulado só de múltipla escolha');
    await p.screenshot({ path: path.join(capturas, '12-prf-funcab.png'), fullPage: true });
  });

  await passo('PRF: simulado no formato Cespe (50 + 70 itens) com nota líquida e mínimos de 2012', async () => {
    await p.goto(PRF + '/simulados/novo');
    await p.getByRole('button', { name: /Formato Cespe \(2012\)/ }).click();
    await p.getByText('Composição possível.').waitFor();
    await p.getByRole('button', { name: /Começar simulado/ }).click();
    await p.waitForURL(/\/simulados\/(?!novo)[\w-]+$/);
    const id = p.url().split('/').pop();
    await p.getByText('0 de 120 respondidas').waitFor();
    const s = await api(p, 'GET', `/api/simulados/${id}`);
    const b = await api(p, 'GET', '/api/banco');
    const por = new Map(b.questoes.map(q => [q.id, q]));
    const sel = s.questoes.map(q => por.get(q));
    const n = a => sel.filter(q => q.subassunto === a).length;
    esperar(sel.every(q => q.tipo === 'ce') && n('Conhecimentos básicos') === 50 && n('Conhecimentos específicos') === 70, 'composição Cespe incorreta');
    await p.locator('.item-ce .ce-btn').first().click();
    await p.getByText(/1 de 120 respondidas/).waitFor();
    await p.getByRole('button', { name: /Finalizar simulado/ }).click();
    await p.getByText(/itens em branco valem zero/).waitFor();
    await p.getByRole('button', { name: /Finalizar e ver resultado/ }).click();
    await p.getByRole('heading', { name: 'Nota líquida' }).waitFor();
    await p.getByText(/Mínimos do Edital n.º 1\/2012/).waitFor();
    esperar(await p.getByRole('heading', { name: 'Pontuação ponderada' }).count() === 0, 'pontuação ponderada num simulado só de certo ou errado');
  });

  await passo('PRF: biblioteca com provas, gabaritos e editais', async () => {
    await p.goto(PRF + '/biblioteca');
    await p.getByText('Provas anteriores').waitFor();
    const m = await api(p, 'GET', '/api/biblioteca');
    esperar(m.arquivos.length === 9, `${m.arquivos.length} arquivos`);
    let falhas = 0;
    for (const a of m.arquivos) { const rr = await p.request.head(new URL(BASE).origin + a.url); if (rr.status() !== 200) falhas++; }
    esperar(falhas === 0, `${falhas} arquivos da biblioteca PRF não abrem`);
  });

  // ---------------------------------------------------------------- curso CLDF · Policial Legislativo
  await passo('CLDF: curso abre com banco próprio, progresso separado e página "O que cai"', async () => {
    await p.goto(CLDF + '/');
    await p.locator('.heroi').waitFor({ timeout: 30000 });
    const b = await api(p, 'GET', '/api/banco');
    esperar(b.questoes.length === 1116 && b.questoes.every(q => q.id.startsWith('CLDF')), `banco CLDF com ${b.questoes.length} questões`);
    esperar(b.questoes.filter(q => q.tipo === 'me').length === 396 && b.questoes.filter(q => q.tipo === 'ce').length === 720, 'formatos do banco CLDF');
    const pr = await api(p, 'GET', '/api/progresso');
    esperar(Object.keys(pr.ultimo).length === 0, 'progresso de outro curso apareceu no curso CLDF');
    await p.getByRole('link', { name: 'O que cai' }).first().click();
    await p.getByRole('heading', { name: /O que cai na prova da Polícia Legislativa/ }).waitFor();
    await p.getByText(/Assuntos que mais caíram/).waitFor();
    await p.screenshot({ path: path.join(capturas, '13-cldf-edital.png') });
  });

  await passo('CLDF: destaques da FCC (itálico e sublinhado) e item de certo ou errado', async () => {
    await p.goto(CLDF + '/questoes/CLDF18A-002');
    await p.locator('.alternativas').waitFor();
    esperar(await p.locator('.alt').count() === 5, 'questão da FCC sem 5 alternativas');
    const enun = p.locator('.enunciado').first();
    esperar(await enun.locator('u').count() > 0 && await enun.locator('em').count() > 0, 'sublinhado/itálico da prova não renderizados');
    esperar(!(await enun.innerText()).includes('__') && !(await enun.innerText()).includes('*'), 'marcas cruas no enunciado');
    await p.locator('.alt').first().click();
    await p.getByRole('button', { name: /Responder/ }).first().click();
    await p.locator('.feedback').first().waitFor();
    await p.screenshot({ path: path.join(capturas, '14-cldf-fcc.png') });
    await p.goto(CLDF + '/questoes/CLDF05P-001');
    await p.locator('.item-ce .ce-btn').first().click();
    await p.getByRole('button', { name: /Responder/ }).first().click();
    await p.locator('.feedback').first().waitFor();
    const pr = await api(p, 'GET', '/api/progresso');
    esperar('CLDF18A-002' in pr.ultimo && 'CLDF05P-001' in pr.ultimo, 'respostas não registradas no curso CLDF');
  });

  await passo('CLDF: simulado no formato FCC · Inspetor (60 questões) com pesos por cargo', async () => {
    await p.goto(CLDF + '/simulados/novo');
    await p.getByRole('button', { name: /Formato FCC · Inspetor/ }).click();
    await p.getByText('Composição possível.').waitFor();
    await p.getByRole('button', { name: /Começar simulado/ }).click();
    await p.waitForURL(/\/simulados\/(?!novo)[\w-]+$/);
    const id = p.url().split('/').pop();
    await p.getByText('0 de 60 respondidas').waitFor();
    const s = await api(p, 'GET', `/api/simulados/${id}`);
    const b = await api(p, 'GET', '/api/banco');
    const por = new Map(b.questoes.map(q => [q.id, q]));
    const sel = s.questoes.map(q => por.get(q));
    esperar(sel.length === 60 && sel.every(q => q.tipo === 'me' && q.prova === '2018 · FCC · Inspetor'), 'simulado FCC com questões de outra prova');
    esperar(sel.filter(q => q.disciplina === 'LP').length === 15 && sel.filter(q => q.disciplina === 'SEGP').length === 6, 'composição por matéria incorreta');
    await p.locator('.alt').first().click();
    await p.getByText(/1 de 60 respondidas/).waitFor();
    await p.getByRole('button', { name: /Finalizar simulado/ }).click();
    await p.getByRole('button', { name: /Finalizar e ver resultado/ }).click();
    await p.getByRole('heading', { name: 'Pontuação ponderada' }).waitFor();
    await p.getByText(/de 120 pontos possíveis/).waitFor();
    await p.getByText(/nota padronizada/).first().waitFor();
    esperar(await p.getByRole('heading', { name: 'Nota líquida' }).count() === 0, 'nota líquida num simulado só de múltipla escolha');
    await p.screenshot({ path: path.join(capturas, '15-cldf-fcc-resultado.png'), fullPage: true });
  });

  await passo('CLDF: simulado no formato Cespe · Policial (50 + 70 itens) com mínimos de 2005', async () => {
    await p.goto(CLDF + '/simulados/novo');
    await p.getByRole('button', { name: /Formato Cespe · Policial/ }).click();
    await p.getByText('Composição possível.').waitFor();
    await p.getByRole('button', { name: /Começar simulado/ }).click();
    await p.waitForURL(/\/simulados\/(?!novo)[\w-]+$/);
    const id = p.url().split('/').pop();
    await p.getByText('0 de 120 respondidas').waitFor();
    const s = await api(p, 'GET', `/api/simulados/${id}`);
    const b = await api(p, 'GET', '/api/banco');
    const por = new Map(b.questoes.map(q => [q.id, q]));
    const sel = s.questoes.map(q => por.get(q));
    const n = a => sel.filter(q => q.subassunto === a).length;
    esperar(sel.every(q => q.tipo === 'ce' && q.prova === '2005 · Cespe/UnB · Policial Legislativo') && n('Conhecimentos básicos') === 50 && n('Conhecimentos específicos') === 70, 'composição Cespe incorreta');
    await p.locator('.item-ce .ce-btn').first().click();
    await p.getByRole('button', { name: /Finalizar simulado/ }).click();
    await p.getByRole('button', { name: /Finalizar e ver resultado/ }).click();
    await p.getByRole('heading', { name: 'Nota líquida' }).waitFor();
    await p.getByText(/Mínimos do Edital n.º 1\/2005/).waitFor();
  });

  await passo('anotações no simulado: marca-texto, caneta, forma, balão, borracha, caneta com pressão e salvamento', async () => {
    await p.goto(CLDF + '/simulados/novo');
    await p.getByRole('button', { name: /Formato FCC · Agente/ }).click();
    await p.getByText('Composição possível.').waitFor();
    await p.getByRole('button', { name: /Começar simulado/ }).click();
    await p.waitForURL(/\/simulados\/(?!novo)[\w-]+$/);
    await p.getByText('0 de 70 respondidas').waitFor();
    const tinta = () => p.evaluate(() => [...document.querySelectorAll('.anot-tinta path:not(.anot-vivo)')].filter(x => (x.getAttribute('d') || '').length > 20).length);
    const folha = () => p.evaluate(() => { const k = Object.keys(localStorage).find(k => k.startsWith('sentinela:anot:') && k !== 'sentinela:anot:indice'); return k ? JSON.parse(localStorage.getItem(k)) : { itens: [] }; });
    const chave = p.getByTestId('chave-anotar');
    esperar(await chave.getAttribute('aria-checked') === 'false', 'anotações deveriam começar desligadas');
    await chave.click();
    await p.getByTestId('barra-anotacao').waitFor();
    // marca-texto: arrastar grifa; clique simples continua respondendo
    const par = p.locator('.anot-area .corpo-texto p, .anot-area .enunciado p').first();
    await par.scrollIntoViewIfNeeded();
    const b = await par.boundingBox();
    await p.mouse.move(b.x + 3, b.y + 8); await p.mouse.down(); await p.mouse.move(b.x + Math.min(260, b.width - 10), b.y + 8, { steps: 10 }); await p.mouse.up();
    await p.waitForFunction(() => document.querySelectorAll('.anot-marcas rect.anot-grifo:not(.previa)').length > 0);
    await p.locator('.alt').first().click();
    await p.getByText(/1 de 70 respondidas/).waitFor();
    // caneta: rabisco e círculo segurado que vira elipse
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.getByRole('button', { name: 'Caneta' }).click();
    const art = await p.locator('.anot-area .questao').boundingBox();
    const cx = art.x + art.width - 160, cy = art.y + 330;
    await p.mouse.move(cx - 60, cy); await p.mouse.down();
    for (let i = 0; i <= 20; i++) await p.mouse.move(cx - 60 + i * 6, cy + Math.sin(i / 2) * 14);
    await p.mouse.up();
    await p.mouse.move(cx + 40, cy + 60); await p.mouse.down();
    for (let i = 0; i <= 36; i++) { const a = (i / 36) * Math.PI * 2; await p.mouse.move(cx + Math.cos(a) * 40, cy + 60 + Math.sin(a) * 26); }
    await p.waitForTimeout(800); await p.mouse.up();
    await p.waitForTimeout(450);
    esperar(await tinta() === 2 && (await folha()).itens.some(i => i.forma === 'elipse'), 'caneta ou reconhecimento de forma falhou');
    // balão
    await p.getByRole('button', { name: 'Balão' }).click();
    const bp = await par.boundingBox();
    await p.mouse.click(bp.x + 40, bp.y + bp.height / 2);
    await p.locator('.anot-nota textarea').waitFor();
    await p.keyboard.type('Revisar art. 37 da CF');
    await p.mouse.click(art.x + art.width - 20, art.y + 160);
    // borracha e desfazer (a questão não pode pular ao trocar de ferramenta)
    await p.getByRole('button', { name: 'Borracha' }).click();
    const art2 = await p.locator('.anot-area .questao').boundingBox();
    esperar(Math.abs(art2.y - art.y) < 1, 'a questão se moveu ao trocar de ferramenta');
    await p.mouse.move(cx - 50, cy - 25); await p.mouse.down(); await p.mouse.move(cx - 50, cy + 20, { steps: 10 }); await p.mouse.up();
    esperar(await tinta() === 1, 'borracha não apagou o rabisco');
    await p.getByRole('button', { name: 'Desfazer' }).click();
    esperar(await tinta() === 2, 'desfazer não trouxe o rabisco');
    // caneta de verdade (pressão) liga o modo "só caneta"
    await p.getByRole('button', { name: 'Caneta' }).click();
    const cdp = await ctx.newCDPSession(p);
    const pen = (type, x, y, force = .6) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force });
    await pen('mousePressed', art.x + 80, art.y + 560);
    for (let i = 1; i <= 15; i++) await pen('mouseMoved', art.x + 80 + i * 8, art.y + 560 + (i % 2) * 6, .2 + i / 25);
    await pen('mouseReleased', art.x + 200, art.y + 560);
    await p.getByText(/Caneta detectada/).waitFor();
    await p.getByRole('button', { name: /Só caneta/ }).waitFor();
    await p.waitForTimeout(450);
    const f = await folha();
    esperar(f.itens.some(i => i.tipo === 'traco' && i.pressao) && f.itens.some(i => i.tipo === 'nota' && i.texto === 'Revisar art. 37 da CF'), 'pressão da caneta ou texto do balão não gravados');
    await p.screenshot({ path: path.join(capturas, '17-anotacoes.png') });
    // tudo volta ao recarregar; a próxima questão começa limpa
    await p.reload();
    await p.getByTestId('barra-anotacao').waitFor();
    await p.waitForTimeout(300);
    esperar(await tinta() === 3 && await p.locator('.anot-nota').count() === 1, 'anotações não voltaram depois de recarregar');
    await p.getByRole('button', { name: /Próxima/ }).click();
    esperar(await tinta() === 0, 'anotações vazaram para a próxima questão');
    await chave.click();
    esperar(await p.getByTestId('barra-anotacao').count() === 0, 'a chave não desligou a barra');
  });

  await passo('CLDF: biblioteca com provas, gabaritos e editais', async () => {
    await p.goto(CLDF + '/biblioteca');
    await p.getByText('Provas anteriores').waitFor();
    const m = await api(p, 'GET', '/api/biblioteca');
    esperar(m.arquivos.length === 16, `${m.arquivos.length} arquivos`);
    let falhas = 0;
    for (const a of m.arquivos) { const rr = await p.request.head(new URL(BASE).origin + a.url); if (rr.status() !== 200) falhas++; }
    esperar(falhas === 0, `${falhas} arquivos da biblioteca CLDF não abrem`);
  });

  await passo('tema escuro e celular sem rolagem horizontal', async () => {
    const m = await ctx.newPage();
    await m.setViewportSize({ width: 390, height: 844 });
    for (const rota of ['/', '/cursos/enem', '/conta', '/cursos/cmt-6ano', '/cursos/cmt-6ano/questoes', '/cursos/cmt-6ano/simulados/novo', '/cursos/cmt-6ano/biblioteca', '/cursos/cmt-6ano/desempenho', `/cursos/cmt-6ano/simulados/${simId}`, '/cursos/seedf-pedagogia', '/cursos/seedf-pedagogia/edital', '/cursos/seedf-pedagogia/questoes/SE22A-008', '/cursos/seedf-pedagogia/biblioteca', '/cursos/prf-agente-administrativo', '/cursos/prf-agente-administrativo/edital', '/cursos/prf-agente-administrativo/questoes/PRF14A-019', '/cursos/prf-agente-administrativo/questoes/PRF12C-061', '/cursos/cldf-policial-legislativo', '/cursos/cldf-policial-legislativo/edital', '/cursos/cldf-policial-legislativo/questoes/CLDF18I-021', '/cursos/cldf-policial-legislativo/simulados/novo']) {
      await m.goto(BASE + rota);
      await m.waitForTimeout(700);
      const larg = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (larg > 1) { const largos = await m.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).slice(0, 4).map(e => e.tagName + '.' + e.className)); throw new Error(`rolagem horizontal de ${larg}px em ${rota}: ${largos.join(' ')}`); }
    }
    await m.getByRole('button', { name: 'Mais', exact: true }).click();
    await m.getByRole('link', { name: 'Biblioteca' }).click();
    await m.waitForURL(/biblioteca/);
    await m.screenshot({ path: path.join(capturas, '05-celular.png') });
    await m.emulateMedia({ colorScheme: 'dark' });
    await m.goto(CMT + '/');
    esperar(await m.evaluate(() => document.documentElement.dataset.tema) === 'escuro', 'tema escuro automático não aplicado');
    await m.locator('.heroi').waitFor(); await m.waitForTimeout(900);
    await m.screenshot({ path: path.join(capturas, '06-escuro.png') });
    await m.close();
  });

  await passo('isolamento: regras do Firestore impedem ler dados de outra conta', async () => {
    const c2 = await nav.newContext();
    await c2.addInitScript(() => { try { localStorage.setItem('sentinela-teste', '1'); } catch {} });
    const p2 = await c2.newPage();
    await p2.goto(BASE + '/');
    await p2.getByRole('button', { name: /Criar conta/ }).click();
    await p2.getByLabel('Nome').fill('Outro E2E');
    await p2.getByLabel('E-mail').fill(EMAIL_B);
    await p2.getByLabel('Senha').fill(SENHA);
    await p2.getByRole('button', { name: 'Criar conta', exact: true }).click();
    await p2.getByRole('heading', { name: /Outro/ }).waitFor();
    const e = await api(p2, 'GET', '/api/estatisticas');
    esperar(e.tentativas === 0, 'a segunda conta viu respostas da primeira');
    const a = await tokenRest(EMAIL_A), b = await tokenRest(EMAIL_B);
    const base = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/usuarios/${a.localId}/simulados`;
    const alheio = await fetch(base, { headers: { Authorization: `Bearer ${b.idToken}` } });
    esperar(alheio.status === 403, `leitura de dados de outra conta retornou ${alheio.status}`);
    const anonimo = await fetch(base);
    esperar(anonimo.status === 403, `leitura sem login retornou ${anonimo.status}`);
    const proprio = await fetch(base, { headers: { Authorization: `Bearer ${a.idToken}` } });
    esperar(proprio.status === 200, `leitura dos próprios dados retornou ${proprio.status}`);
    const forjada = await fetch(`https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/usuarios/${b.localId}/respostas`, { method: 'POST', headers: { Authorization: `Bearer ${b.idToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { q: { stringValue: 'X' }, c: { integerValue: '7' } } }) });
    esperar(forjada.status === 403, `gravação fora do formato retornou ${forjada.status}`);
    const cursoAlheio = await fetch(`https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/usuarios/${a.localId}/cursos/seedf-pedagogia/respostas`, { headers: { Authorization: `Bearer ${b.idToken}` } });
    esperar(cursoAlheio.status === 403, `leitura do progresso SEEDF de outra conta retornou ${cursoAlheio.status}`);
    const cursoProprio = await fetch(`https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/usuarios/${a.localId}/cursos/seedf-pedagogia/respostas`, { headers: { Authorization: `Bearer ${a.idToken}` } });
    const docs = (await cursoProprio.json()).documents ?? [];
    esperar(cursoProprio.status === 200 && docs.length > 0, `progresso SEEDF próprio: ${cursoProprio.status}, ${docs.length} respostas`);
    await p2.goto(BASE + '/conta');
    await p2.getByRole('button', { name: /Excluir minha conta/ }).click();
    await p2.getByLabel('Senha para confirmar').fill(SENHA);
    await p2.getByRole('button', { name: 'Excluir tudo' }).click();
    await p2.getByRole('button', { name: /Criar conta/ }).waitFor();
    await c2.close();
  });

  await passo('excluir conta apaga os dados e o acesso', async () => {
    await p.goto(CMT + '/configuracoes');
    await p.getByRole('button', { name: /Excluir minha conta/ }).click();
    await p.getByLabel('Senha para confirmar').fill(SENHA);
    await p.getByRole('button', { name: 'Excluir tudo' }).click();
    await p.getByRole('button', { name: /Criar conta/ }).waitFor();
    const r = await tokenRest(EMAIL_A);
    esperar(!r.idToken, 'a conta ainda permite login após a exclusão');
  });

  await passo('sem erros de JavaScript no console', async () => { esperar(errosConsole.length === 0, errosConsole.slice(0, 3).join(' | ')); });
} finally {
  await nav.close();
  servidor?.kill();
}
const falhas = resultados.filter(r => !r.ok);
fs.writeFileSync(path.join(capturas, 'resultado.json'), JSON.stringify(resultados, null, 1));
console.log(`\n${resultados.length - falhas.length}/${resultados.length} passos aprovados`);
process.exit(falhas.length ? 1 : 0);
