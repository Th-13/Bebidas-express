import type { FastifyInstance } from 'fastify';
import { createProdutoSchema } from './produtos.schema.js';
import { adjustStock, createProduct, listProdutosByLoja } from './produtos.service.js';

export async function produtosRoutes(app: FastifyInstance) {
  app.get('/api/lojas/:lojaId/produtos', async (request) => {
    const params = request.params as { lojaId: string };
    return listProdutosByLoja(params.lojaId);
  });

  app.post('/api/produtos', async (request) => {
    const body = createProdutoSchema.parse(request.body);
    return createProduct({
      lojaId: body.lojaId,
      categoriaId: body.categoriaId,
      nome: body.nome,
      descricao: body.descricao,
      preco: body.preco,
      estoque: body.estoque,
      imagemUrl: body.imagemUrl || undefined,
      alcoolico: body.alcoolico,
      idadeRestrita: body.idadeRestrita,
    });
  });

  app.patch('/api/produtos/:produtoId/estoque', async (request) => {
    const params = request.params as { produtoId: string };
    const body = request.body as { delta: number; motivo: string };
    return adjustStock(params.produtoId, Number(body.delta), body.motivo || 'AJUSTE');
  });
}
