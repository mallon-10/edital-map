import { describe, expect, it } from 'vitest';
import { CATEGORIAS, categoriaDaBusca } from './categorias';
import { ASSUNTOS } from './seo/assuntos';

describe('categorias', () => {
  it('são os assuntos do site, em ordem alfabética e com inicial maiúscula', () => {
    expect(CATEGORIAS).toHaveLength(ASSUNTOS.length);
    const nomes = CATEGORIAS.map((c) => c.nome);
    expect([...nomes].sort((a, b) => a.localeCompare(b, 'pt-BR'))).toEqual(nomes);
    expect(nomes).toContain('Móveis');
    expect(nomes).toContain('EPI');
  });
  it('reconhece a busca atual pelo termo ou pelo nome', () => {
    expect(categoriaDaBusca('mobiliário')?.slug).toBe('moveis');
    expect(categoriaDaBusca('Móveis')?.slug).toBe('moveis');
    expect(categoriaDaBusca('uniforme')?.slug).toBe('uniformes');
    expect(categoriaDaBusca('móveis para creche')).toBeNull();
    expect(categoriaDaBusca('')).toBeNull();
  });
});
