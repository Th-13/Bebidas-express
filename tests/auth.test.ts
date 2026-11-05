import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from '../src/modules/auth/auth.schema.js';

describe('auth schema', () => {
  it('aceita payload de cadastro válido', () => {
    const payload = {
      nome: 'Maria Silva',
      email: 'maria@teste.com',
      senha: 'senhasegura123',
      perfil: 'CONSUMIDOR',
      aceitaTermos: true,
    };

    expect(registerSchema.parse(payload)).toMatchObject(payload);
  });

  it('rejeita cadastro com senha curta', () => {
    expect(() => registerSchema.parse({
      nome: 'Maria',
      email: 'maria@teste.com',
      senha: 'curta',
      perfil: 'CONSUMIDOR',
    })).toThrow();
  });

  it('valida login com senha mínima e e-mail válido', () => {
    expect(loginSchema.parse({
      email: 'usuario@teste.com',
      senha: 'senhasegura123',
    })).toMatchObject({
      email: 'usuario@teste.com',
      senha: 'senhasegura123',
    });
  });
});
