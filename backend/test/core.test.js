const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isLatitude,
  isLongitude,
  isNonEmptyString,
  isPositiveInteger,
  isValidEmail,
  isValidImageUrl,
  isValidPassword,
  isUuid,
  normalizeEmail,
} = require('../lib/validation');
const { canTransitionOrder } = require('../lib/order-status');

test('coordinates accept valid geographic bounds and reject blanks or invalid types', () => {
  assert.equal(isLatitude('-90'), true);
  assert.equal(isLatitude(90), true);
  assert.equal(isLatitude(90.01), false);
  assert.equal(isLatitude(''), false);
  assert.equal(isLatitude(false), false);
  assert.equal(isLongitude('-180'), true);
  assert.equal(isLongitude(180), true);
  assert.equal(isLongitude(180.01), false);
});

test('text, email, password, URL, quantity, and UUID validation enforce limits', () => {
  assert.equal(isNonEmptyString('  Adega  ', 120), true);
  assert.equal(isNonEmptyString(' ', 120), false);
  assert.equal(isValidEmail('cliente@example.com'), true);
  assert.equal(isValidEmail('nao-e-email'), false);
  assert.equal(normalizeEmail('  Cliente@Example.COM  '), 'cliente@example.com');
  assert.equal(isValidPassword('senha-com-10'), true);
  assert.equal(isValidPassword('curta'), false);
  assert.equal(isValidImageUrl('https://images.example.com/product.png'), true);
  assert.equal(isValidImageUrl('javascript:alert(1)'), false);
  assert.equal(isPositiveInteger(100, 100), true);
  assert.equal(isPositiveInteger(0), false);
  assert.equal(isUuid('b0abbd45-7d84-4b6f-9f42-4cc7d39bf010'), true);
  assert.equal(isUuid('not-a-uuid'), false);
});

test('orders can only move through the supported delivery lifecycle', () => {
  assert.equal(canTransitionOrder('recebido', 'em_preparacao'), true);
  assert.equal(canTransitionOrder('recebido', 'cancelado'), true);
  assert.equal(canTransitionOrder('em_preparacao', 'saiu_para_entrega'), true);
  assert.equal(canTransitionOrder('saiu_para_entrega', 'entregue'), true);
  assert.equal(canTransitionOrder('recebido', 'entregue'), false);
  assert.equal(canTransitionOrder('entregue', 'cancelado'), false);
  assert.equal(canTransitionOrder('estado-invalido', 'entregue'), false);
});
