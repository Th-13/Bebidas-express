import { describe, expect, it } from 'vitest';
import { calculateCommission, fromCents, toCents } from '../src/shared/money.js';

describe('money helpers', () => {
  it('converte valores para centavos com precisão', () => {
    expect(toCents(19.99)).toBe(1999);
    expect(toCents('19,99')).toBe(1999);
  });

  it('converte valores a partir de centavos', () => {
    expect(fromCents(1999)).toBe(19.99);
  });

  it('calcula comissão de 10%', () => {
    expect(calculateCommission(5000, 10)).toBe(500);
  });
});
