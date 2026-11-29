import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { abrirBanco } from '../../server/db.ts';
import { carregarBanco } from '../../server/data.ts';
import { criarApp } from '../../server/app.ts';
import { isSimulavel, type Questao } from '../../shared/types.ts';

let server: Server; let base = '';
const banco = carregarBanco(path.resolve('server/data'));
const sim = banco.questoes.filter(isSimulavel);

class Cliente {
  cookie = '';
  async req(metodo: string, url: string, corpo?: unknown) {
    const r = await fetch(base + url, {
      method: metodo,
      headers: { ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(this.cookie ? { Cookie: this.cookie } : {}) },
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });
    const sc = r.headers.get('set-cookie');
    if (sc) this.cookie = sc.split(';')[0];
    const tipo = r.headers.get('content-type') ?? '';
    return { status: r.status, corpo: tipo.includes('json') ? await r.json() : await r.text(), headers: r.headers };
  }
}

beforeAll(async () => {
  const app = criarApp({ db: abrirBanco(':memory:'), banco, arquivosDir: path.resolve('server/arquivos') });
  server = app.listen(0);
  await new Promise(r => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());

describe('autenticação e controle de acesso', () => {
  it('exige login nas rotas protegidas', async () => {
    const c = new Cliente();
    expect((await c.req('GET', '/api/banco')).status).toBe(401);
    expect((await c.req('GET', '/api/estatisticas')).status).toBe(401);
    expect((await c.req('GET', '/arquivos/biblioteca.json')).status).toBe(401);
  });
  it('cadastro valida dados, impede duplicidade e cria sessão', async () => {
    const c = new Cliente();
    expect((await c.req('POST', '/api/auth/cadastro', { usuario: 'a', nome: 'X', senha: '123' })).status).toBe(400);
    const r = await c.req('POST', '/api/auth/cadastro', { usuario: 'maria', nome: 'Maria', senha: 'senha-forte-1' });
    expect(r.status).toBe(201);
    expect(r.headers.get('set-cookie')).toMatch(/HttpOnly/i);
    expect((await c.req('GET', '/api/auth/eu')).corpo.usuario.usuario).toBe('maria');
    expect((await new Cliente().req('POST', '/api/auth/cadastro', { usuario: 'MARIA', nome: 'Outra', senha: 'senha-forte-2' })).status).toBe(409);
  });
  it('login com senha errada falha e sair encerra a sessão', async () => {
    const c = new Cliente();
    expect((await c.req('POST', '/api/auth/login', { usuario: 'maria', senha: 'errada!!' })).status).toBe(401);
    expect((await c.req('POST', '/api/auth/login', { usuario: 'maria', senha: 'senha-forte-1' })).status).toBe(200);
    expect((await c.req('GET', '/api/progresso')).status).toBe(200);
    await c.req('POST', '/api/auth/sair', {});
    expect((await c.req('GET', '/api/progresso')).status).toBe(401);
  });
  it('bloqueia requisições de outra origem (CSRF) e corpo que não seja JSON', async () => {
    const r = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://malicioso.example' }, body: '{}' });
    expect(r.status).toBe(403);
    const r2 = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'usuario=x' });
    expect(r2.status).toBe(415);
  });
});

describe('respostas, favoritos e isolamento entre usuários', () => {
  const a = new Cliente(); const b = new Cliente();
  const me = sim.find(q => q.tipo === 'me')! as Questao;
  const ce = sim.find(q => q.tipo === 'ce')! as Questao;
  beforeAll(async () => {
    await a.req('POST', '/api/auth/cadastro', { usuario: 'ana', nome: 'Ana', senha: 'senha-forte-a' });
    await b.req('POST', '/api/auth/cadastro', { usuario: 'bia', nome: 'Bia', senha: 'senha-forte-b' });
  });
  it('corrige no servidor e registra a resposta', async () => {
    const errada = ['A', 'B', 'C', 'D', 'E'].find(l => l !== me.gabarito)!;
    const r1 = await a.req('POST', '/api/respostas', { questaoId: me.id, resposta: errada, tempoMs: 15000, contexto: 'pratica' });
    expect(r1.status).toBe(200);
    expect(r1.corpo.correcao.correta).toBe(false);
    const r2 = await a.req('POST', '/api/respostas', { questaoId: me.id, resposta: me.gabarito, tempoMs: 9000, contexto: 'pratica' });
    expect(r2.corpo.correcao.correta).toBe(true);
    const r3 = await a.req('POST', '/api/respostas', { questaoId: ce.id, resposta: ce.gabarito, contexto: 'pratica' });
    expect(r3.corpo.correcao.pontos).toBe(1);
    const p = await a.req('GET', '/api/progresso');
    expect(p.corpo.ultimo[me.id]).toBe(true);
  });
  it('rejeita respostas inválidas e questões sem gabarito', async () => {
    expect((await a.req('POST', '/api/respostas', { questaoId: me.id, resposta: 'Z', contexto: 'pratica' })).status).toBe(400);
    expect((await a.req('POST', '/api/respostas', { questaoId: 'PS2019-LP-06', resposta: 'A', contexto: 'pratica' })).status).toBe(422);
    expect((await a.req('POST', '/api/respostas', { questaoId: 'NAO-EXISTE', resposta: 'A', contexto: 'pratica' })).status).toBe(404);
  });
  it('erro entra no caderno de revisão', async () => {
    const r = await a.req('GET', '/api/revisao');
    expect(r.corpo.itens.map((i: any) => i.questao_id)).toContain(me.id);
  });
  it('favoritos e anotações são individuais', async () => {
    await a.req('PUT', `/api/favoritos/${me.id}`, {});
    await a.req('PUT', `/api/anotacoes/${me.id}`, { texto: 'lembrar da regra' });
    expect((await a.req('GET', '/api/progresso')).corpo.favoritos).toContain(me.id);
    const pb = await b.req('GET', '/api/progresso');
    expect(pb.corpo.favoritos).toEqual([]);
    expect(pb.corpo.ultimo).toEqual({});
    expect((await b.req('GET', '/api/estatisticas')).corpo.tentativas).toBe(0);
  });
  it('estatísticas refletem exatamente os registros', async () => {
    const e = (await a.req('GET', '/api/estatisticas')).corpo;
    expect(e.tentativas).toBe(3);
    expect(e.distintas).toBe(2);
    expect(e.acertos).toBe(2);
    expect(e.aproveitamento).toBeCloseTo(2 / 3);
  });
});

describe('simulados', () => {
  const c = new Cliente();
  beforeAll(async () => { await c.req('POST', '/api/auth/cadastro', { usuario: 'caio', nome: 'Caio', senha: 'senha-forte-c' }); });
  it('cria com composição exata e informa falta de questões', async () => {
    const r = await c.req('POST', '/api/simulados', {
      titulo: 'Teste', modo: 'prova', cronometro: true,
      config: { filtros: {}, total: 20, cotas: { disciplina: { LP: 8, MA: 12 }, origem: { real: 5, inedita: 15 } }, seed: 11 },
    });
    expect(r.status).toBe(201);
    const ids: string[] = r.corpo.questoes;
    expect(ids.length).toBe(20);
    const qs = ids.map(i => banco.porId.get(i)!);
    expect(qs.filter(q => q.disciplina === 'MA').length).toBe(12);
    expect(qs.filter(q => q.origem === 'real').length).toBe(5);
    const falta = await c.req('POST', '/api/simulados', { titulo: 'X', modo: 'prova', cronometro: false, config: { filtros: { provas: ['PS2013'], origem: 'real' }, total: 40 } });
    expect(falta.status).toBe(422);
    expect(falta.corpo.erro).toMatch(/apenas/);
  });
  it('salva progresso, finaliza, apura corretamente e não duplica registros', async () => {
    const r = await c.req('POST', '/api/simulados', { titulo: 'Apuração', modo: 'prova', cronometro: false, config: { filtros: { tipos: ['me'] }, total: 10, seed: 99 } });
    const id = r.corpo.id; const ids: string[] = r.corpo.questoes;
    const respostas: Record<string, string | null> = {};
    ids.forEach((q, i) => { const g = banco.porId.get(q)!.gabarito as string; respostas[q] = i < 6 ? g : i < 9 ? (g === 'A' ? 'B' : 'A') : null; });
    const estado = { respostas, marcadas: [ids[2]], reveladas: [], atual: 4, tempos: Object.fromEntries(ids.map(i => [i, 30000])), decorridoMs: 300000 };
    expect((await c.req('PUT', `/api/simulados/${id}/estado`, estado)).status).toBe(200);
    const salvo = await c.req('GET', `/api/simulados/${id}`);
    expect(salvo.corpo.estado.atual).toBe(4);
    expect(salvo.corpo.estado.marcadas).toEqual([ids[2]]);
    // estado com questão alheia é rejeitado
    expect((await c.req('PUT', `/api/simulados/${id}/estado`, { ...estado, respostas: { 'PS2013-LP-01': 'A' } })).status).toBe(400);
    const f = await c.req('POST', `/api/simulados/${id}/finalizar`, {});
    expect(f.corpo.status).toBe('finalizado');
    expect(f.corpo.acertos).toBe(6);
    expect(f.corpo.pontos).toBe(6);
    const f2 = await c.req('POST', `/api/simulados/${id}/finalizar`, {});
    expect(f2.corpo.acertos).toBe(6);
    const e = (await c.req('GET', '/api/estatisticas')).corpo;
    expect(e.tentativas).toBe(10);
    expect(e.acertos).toBe(6);
    expect((await c.req('PUT', `/api/simulados/${id}/estado`, estado)).status).toBe(409);
    const det = await c.req('GET', `/api/simulados/${id}`);
    expect(Object.keys(det.corpo.correcoes).length).toBe(10);
  });
  it('refazer gera nova tentativa com as mesmas questões e permite comparação', async () => {
    const lista = (await c.req('GET', '/api/simulados')).corpo;
    const fin = lista.find((s: any) => s.status === 'finalizado');
    const novo = await c.req('POST', `/api/simulados/${fin.id}/refazer`, {});
    expect(novo.status).toBe(201);
    const original = await c.req('GET', `/api/simulados/${fin.id}`);
    expect(novo.corpo.questoes).toEqual(original.corpo.questoes);
    await c.req('POST', `/api/simulados/${novo.corpo.id}/finalizar`, {});
    const e = (await c.req('GET', '/api/estatisticas')).corpo;
    expect(e.comparacoes.length).toBe(1);
    expect(e.comparacoes[0].tentativas.length).toBe(2);
  });
  it('um usuário não acessa simulado de outro', async () => {
    const outro = new Cliente();
    await outro.req('POST', '/api/auth/cadastro', { usuario: 'davi', nome: 'Davi', senha: 'senha-forte-d' });
    const lista = (await c.req('GET', '/api/simulados')).corpo;
    expect((await outro.req('GET', `/api/simulados/${lista[0].id}`)).status).toBe(404);
    expect((await outro.req('POST', `/api/simulados/${lista[0].id}/finalizar`, {})).status).toBe(404);
  });
  it('exporta histórico em CSV', async () => {
    const r = await c.req('GET', '/api/exportar?formato=csv');
    expect(r.status).toBe(200);
    expect(String(r.corpo).split('\r\n').length).toBe(1 + 20);
  });
});
