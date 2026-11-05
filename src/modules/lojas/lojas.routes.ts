import type { FastifyInstance } from 'fastify';
import { registerLojaSchema } from './lojas.schema.js';
import { createStore, listVisibleStores, setStoreApproval } from './lojas.service.js';

export async function lojasRoutes(app: FastifyInstance) {
  app.get('/api/lojas', async (request) => {
    const params = request.query as { regiaoId?: string };
    return listVisibleStores(params.regiaoId);
  });

  app.post('/api/lojas', async (request) => {
    const body = registerLojaSchema.parse(request.body);
    const userId = (request as any).user?.sub ?? '00000000-0000-0000-0000-000000000000';

    return createStore({
      usuarioId: userId,
      nomeFantasia: body.nomeFantasia,
      cnpj: body.cnpj,
      regiaoId: body.regiaoId,
      tipo: body.tipo,
      taxaEntrega: body.taxaEntrega,
      comissaoPercentual: body.comissaoPercentual,
      raioEntregaKm: body.raioEntregaKm,
      descricao: body.descricao,
      corPrimaria: body.corPrimaria,
    });
  });

  app.patch('/api/admin/lojas/:id/aprovacao', async (request) => {
    const params = request.params as { id: string };
    const body = request.body as { aprovado: boolean };
    return setStoreApproval(params.id, Boolean(body.aprovado));
  });
}
