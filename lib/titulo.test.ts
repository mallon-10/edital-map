import { describe, expect, it } from 'vitest';
import { contarPalavras, MAX_PALAVRAS, palavrasInventadas, tituloFiel, tituloSimples } from './titulo';

const t = (objeto: string) => tituloSimples(objeto).titulo;

describe('tituloSimples', () => {
  it.each([
    ['REGISTRO DE PREÇOS PARA FUTURA E EVENTUAL AQUISIÇÃO DE MOBILIÁRIOS DESTINADOS AO ATENDIMENTO DAS NECESSIDADES DAS UNIDADES ESCOLARES DA SECRETARIA MUNICIPAL DE EDUCAÇÃO', 'Aquisição de mobiliário escolar'],
    ['CONTRATAÇÃO DE EMPRESA ESPECIALIZADA NA PRESTAÇÃO DE SERVIÇOS CONTINUADOS DE MANUTENÇÃO PREVENTIVA E CORRETIVA DE EQUIPAMENTOS DE AR CONDICIONADO', 'Manutenção de equipamentos de ar-condicionado'],
    ['EVENTUAL E FUTURA AQUISIÇÃO DE GÊNEROS ALIMENTÍCIOS DESTINADOS À MERENDA ESCOLAR DA REDE MUNICIPAL DE ENSINO', 'Aquisição de alimentos para merenda escolar'],
    ['CONTRATAÇÃO DE PESSOA JURÍDICA ESPECIALIZADA PARA EXECUÇÃO DE OBRA DE PAVIMENTAÇÃO ASFÁLTICA EM VIAS PÚBLICAS', 'Obras de pavimentação asfáltica'],
  ])('%s', (objeto, esperado) => expect(t(objeto)).toBe(esperado));

  it('preserva quantidade e característica que diferenciam', () => {
    expect(t('[LICITANET] - AQUISIÇÃO DE 01 (UM) VEÍCULO AUTOMOTOR TIPO VAN, NOVO, ZERO QUILÔMETRO, COM ANO DE FABRICAÇÃO/MODELO 2026')).toBe('Aquisição de 1 veículo automotor tipo van');
    expect(t('Registro de preços para futura e eventual aquisição de luminárias públicas com tecnologia LED, destinadas à manutenção')).toBe('Aquisição de luminárias públicas com tecnologia LED');
  });
  it('credenciamento: "de" para quem, "para" o serviço', () => {
    expect(t('CREDENCIAMENTO DE EMISSORAS DE RÁDIO')).toBe('Credenciamento de emissoras de rádio');
    expect(t('CREDENCIAMENTO de pessoa jurídica especializada na prestação de serviços de EXAMES LABORATORIAIS, a serem realizados aos usuários')).toBe('Credenciamento para exames laboratoriais');
  });
  it('nome próprio fica, palavra comum com maiúscula não', () => {
    expect(t('Contratação de empresa especializada para execução da construção de uma ponte de concreto sobre o Rio Baitaca')).toBe('Construção de uma ponte de concreto sobre o Rio Baitaca');
    expect(t('Aquisição de Materiais Hospitalares para Crioablação.')).toBe('Aquisição de materiais hospitalares para Crioablação');
  });
  it('objeto curto, vazio ou só burocrático não quebra nem some', () => {
    expect(t('Fretamento')).toBe('Fretamento');
    expect(t('REGISTRO DE PREÇOS').length).toBeGreaterThan(5);
    expect(t('')).toBe('');
  });
  it('nunca passa de 12 palavras, nem termina em preposição ou reticências', () => {
    const longo = 'Contratação de empresa especializada para o fornecimento, transporte, montagem, desmontagem, higienização, conservação e guarda de estruturas metálicas modulares cobertas com lona antichamas para eventos oficiais';
    expect(contarPalavras(t(longo))).toBeLessThanOrEqual(MAX_PALAVRAS);
    expect(t(longo)).not.toMatch(/(?:…|\s(?:de|da|do|e|para|com))$/);
  });
});

describe('fidelidade', () => {
  it('acusa palavra que não está no objeto e aceita as equivalentes', () => {
    expect(palavrasInventadas('Aquisição de notebooks gamer', 'Aquisição de notebooks')).toEqual(['gamer']);
    expect(tituloFiel('Aquisição de alimentos para merenda escolar', 'GÊNEROS ALIMENTÍCIOS DESTINADOS À MERENDA')).toBe(true);
  });
});
