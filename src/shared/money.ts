export function toCents(value: number | string): number {
  const numericValue = typeof value === 'string' ? Number(value.replace(',', '.')) : Number(value);
  if (!Number.isFinite(numericValue)) {
    throw new Error('Valor monetário inválido.');
  }

  return Math.round(numericValue * 100);
}

export function fromCents(value: number): number {
  return Number((value / 100).toFixed(2));
}

export function calculateCommission(subtotal: number, commissionPercent: number): number {
  return Math.round((subtotal * commissionPercent) / 100);
}
