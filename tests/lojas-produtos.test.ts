import { describe, expect, it } from 'vitest';
import { registerLojaSchema } from '../src/modules/lojas/lojas.schema.js';
import { createProdutoSchema } from '../src/modules/produtos/produtos.schema.js';

describe('lojas e produtos schema', () => {
  it('aceita dados válidos de loja', () => {
    const payload = {
      nomeFantasia: 'Adega Central',
      cnpj: '12345678000199',
      tipo: 'ADEGA',
      regiaoId: '11111111-1111-4111-8111-111111111111',
      taxaEntrega: 9.5,
      comissaoPercentual: 10,
      raioEntregaKm: 12,
      corPrimaria: '#FF9900',
    };

    expect(registerLojaSchema.parse(payload)).toMatchObject(payload);
  });

  it('aceita dados válidos de produto', () => {
    const payload = {
      lojaId: '11111111-1111-4111-8111-111111111111',
      categoriaId: 1,
      nome: 'Cerveja Lager',
      preco: 28.9,
      estoque: 20,
      alcoolico: true,
      idadeRestrita: true,
    };

    expect(createProdutoSchema.parse(payload)).toMatchObject(payload);
  });
});
