import { and, eq } from 'drizzle-orm';
import { db } from '../../config/db.js';
import { movimentacoesEstoque, produtos } from '../../db/schema.js';

export async function createProduct(payload: {
  lojaId: string;
  categoriaId: number;
  nome: string;
  descricao?: string;
  preco: number;
  estoque: number;
  imagemUrl?: string;
  alcoolico?: boolean;
  idadeRestrita?: boolean;
}) {
  const [product] = await db.insert(produtos).values({
    lojaId: payload.lojaId,
    categoriaId: payload.categoriaId,
    nome: payload.nome,
    descricao: payload.descricao,
    preco: String(payload.preco),
    estoqueTotal: payload.estoque,
    imagemUrl: payload.imagemUrl,
    alcoolico: Boolean(payload.alcoolico),
    idadeRestrita: Boolean(payload.idadeRestrita),
    ativo: true,
  }).returning();

  if (payload.estoque > 0) {
    await db.insert(movimentacoesEstoque).values({
      produtoId: product.id,
      tipo: 'ENTRADA',
      quantidade: payload.estoque,
      motivo: 'CADASTRO_INICIAL',
      referencia: 'seed',
    });
  }

  return product;
}

export async function listProdutosByLoja(lojaId: string) {
  return db.query.produtos.findMany({
    where: and(eq(produtos.lojaId, lojaId), eq(produtos.ativo, true)),
  });
}

export async function adjustStock(produtoId: string, delta: number, motivo: string) {
  const produto = await db.query.produtos.findFirst({ where: eq(produtos.id, produtoId) });
  if (!produto) {
    throw new Error('Produto não encontrado.');
  }

  const novosEstoque = produto.estoqueTotal + delta;
  if (novosEstoque < 0) {
    throw new Error('Estoque insuficiente para a operação.');
  }

  await db.transaction(async (tx) => {
    await tx.update(produtos).set({
      estoqueTotal: novosEstoque,
      updatedAt: new Date(),
    }).where(eq(produtos.id, produtoId));

    await tx.insert(movimentacoesEstoque).values({
      produtoId,
      tipo: delta > 0 ? 'ENTRADA' : 'BAIXA',
      quantidade: delta,
      motivo,
      referencia: 'ajuste-manual',
    });
  });

  return { produtoId, estoqueFinal: novosEstoque };
}
