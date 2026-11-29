import { describe, expect, it } from 'vitest';
import { CATEGORIAS, CURSOS, caminhoCurso, cursoPorSlug, disponivel } from '../../web/src/plataforma/cursos.ts';
import { prefixar } from '../../web/src/plataforma/navegacao.tsx';

describe('catálogo de cursos', () => {
  it('slugs são únicos e válidos para endereço', () => {
    const slugs = CURSOS.map(c => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('todo curso pertence a uma categoria existente e toda categoria tem curso', () => {
    const ids = new Set(CATEGORIAS.map(c => c.id));
    for (const c of CURSOS) expect(ids.has(c.categoria), c.slug).toBe(true);
    for (const cat of CATEGORIAS) expect(CURSOS.some(c => c.categoria === cat.id), cat.id).toBe(true);
  });

  it('identidade visual e textos obrigatórios estão preenchidos', () => {
    for (const c of CURSOS) {
      expect(c.matiz, c.slug).toBeGreaterThanOrEqual(0);
      expect(c.matiz, c.slug).toBeLessThanOrEqual(360);
      expect(c.titulo.trim().length, c.slug).toBeGreaterThan(2);
      expect(c.descricao.trim().length, c.slug).toBeGreaterThan(10);
      expect(c.icone, c.slug).toBeTruthy();
    }
  });

  it('o curso do CMT está disponível e os demais estão em preparação', () => {
    const cmt = cursoPorSlug('cmt-6ano')!;
    expect(disponivel(cmt)).toBe(true);
    expect(caminhoCurso(cmt)).toBe('/cursos/cmt-6ano');
    expect(CURSOS.filter(disponivel).map(c => c.slug)).toEqual(['cmt-6ano']);
  });
});

describe('navegação com escopo de curso', () => {
  const base = '/cursos/cmt-6ano';
  it('acrescenta a base a caminhos absolutos do curso', () => {
    expect(prefixar(base, '/')).toBe(base);
    expect(prefixar(base, '/questoes')).toBe(`${base}/questoes`);
    expect(prefixar(base, '/questoes?f=abc')).toBe(`${base}/questoes?f=abc`);
    expect(prefixar(base, { pathname: '/simulados/novo', search: '?manual=1' })).toEqual({ pathname: `${base}/simulados/novo`, search: '?manual=1' });
  });
  it('não mexe em caminhos relativos, externos ou sem base', () => {
    expect(prefixar(base, 'questoes')).toBe('questoes');
    expect(prefixar(base, '//exemplo.com/x')).toBe('//exemplo.com/x');
    expect(prefixar('', '/questoes')).toBe('/questoes');
  });
});
