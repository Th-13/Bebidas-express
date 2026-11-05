import { z } from 'zod';

export const createProdutoSchema = z.object({
  lojaId: z.string().uuid(),
  categoriaId: z.coerce.number().int().positive(),
  nome: z.string().trim().min(2).max(120),
  descricao: z.string().trim().max(500).optional(),
  preco: z.coerce.number().positive().max(1000000),
  estoque: z.coerce.number().int().nonnegative().default(0),
  imagemUrl: z.string().url().max(2048).optional().or(z.literal('')),
  alcoolico: z.boolean().default(false),
  idadeRestrita: z.boolean().default(false),
});
