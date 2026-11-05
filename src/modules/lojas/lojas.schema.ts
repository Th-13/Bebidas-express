import { z } from 'zod';

export const registerLojaSchema = z.object({
  nomeFantasia: z.string().trim().min(2).max(120),
  cnpj: z.string().trim().regex(/^\d{14}$/),
  tipo: z.enum(['ADEGA', 'DISTRIBUIDORA', 'CONVENIENCIA']),
  regiaoId: z.string().uuid(),
  taxaEntrega: z.coerce.number().nonnegative().max(5000).default(0),
  comissaoPercentual: z.coerce.number().min(0).max(100).default(10),
  raioEntregaKm: z.coerce.number().int().min(1).max(100).default(10),
  descricao: z.string().trim().max(500).optional(),
  corPrimaria: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  ativa: z.boolean().default(false),
  verificada: z.boolean().default(false),
});

export const lojaListSchema = z.object({
  regiaoId: z.string().uuid().optional(),
  lat: z.coerce.number().optional(),
  lon: z.coerce.number().optional(),
});
