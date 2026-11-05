import { z } from 'zod';

export const registerSchema = z.object({
  nome: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  senha: z.string().min(10).max(72),
  perfil: z.enum(['CONSUMIDOR', 'COMERCIANTE']).default('CONSUMIDOR'),
  dataNascimento: z.string().optional(),
  aceitaTermos: z.boolean().default(true),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  senha: z.string().min(10).max(72),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(16),
});
