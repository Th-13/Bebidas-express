import { and, eq } from 'drizzle-orm';
import { db } from '../../config/db.js';
import { lojas } from '../../db/schema.js';

export async function listVisibleStores(regionId?: string) {
  const rows = await db.query.lojas.findMany({
    where: regionId
      ? and(eq(lojas.regioesId, regionId), eq(lojas.ativa, true), eq(lojas.verificada, true), eq(lojas.regiaoAtiva, true))
      : and(eq(lojas.ativa, true), eq(lojas.verificada, true), eq(lojas.regiaoAtiva, true)),
  });

  return rows;
}

export async function createStore(payload: {
  usuarioId: string;
  nomeFantasia: string;
  cnpj: string;
  regiaoId: string;
  tipo: 'ADEGA' | 'DISTRIBUIDORA' | 'CONVENIENCIA';
  taxaEntrega: number;
  comissaoPercentual: number;
  raioEntregaKm: number;
  descricao?: string;
  corPrimaria?: string;
}) {
  const existing = await db.query.lojas.findFirst({ where: eq(lojas.cnpj, payload.cnpj) });
  if (existing) {
    throw new Error('CNPJ já cadastrado.');
  }

  const [store] = await db.insert(lojas).values({
    usuarioId: payload.usuarioId,
    nomeFantasia: payload.nomeFantasia,
    cnpj: payload.cnpj,
    regioesId: payload.regiaoId,
    tipo: payload.tipo,
    taxaEntrega: String(payload.taxaEntrega),
    comissaoPercentual: String(payload.comissaoPercentual),
    raioEntregaKm: payload.raioEntregaKm,
    descricao: payload.descricao,
    corPrimaria: payload.corPrimaria,
    verificada: false,
    ativa: true,
    regiaoAtiva: true,
  }).returning();

  return store;
}

export async function setStoreApproval(storeId: string, approved: boolean) {
  const [store] = await db.update(lojas).set({
    verificada: approved,
    updatedAt: new Date(),
  }).where(eq(lojas.id, storeId)).returning();

  return store;
}
