function isNonEmptyString(value, maxLength) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLength;
}

function isLatitude(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) return false;
  const number = Number(value);
  return Number.isFinite(number) && number >= -90 && number <= 90;
}

function isLongitude(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) return false;
  const number = Number(value);
  return Number.isFinite(number) && number >= -180 && number <= 180;
}

function isPositiveInteger(value, max = 100) {
  return Number.isInteger(value) && value > 0 && value <= max;
}

function isValidEmail(value) {
  return typeof value === 'string'
    && value.length <= 254
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isUuid(value) {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function isValidPassword(value) {
  return typeof value === 'string'
    && Buffer.byteLength(value, 'utf8') >= 10
    && Buffer.byteLength(value, 'utf8') <= 72;
}

function isValidImageUrl(value) {
  if (value === null || value === undefined || value === '') return true;
  if (typeof value !== 'string' || value.length > 2048) return false;

  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

function normalizeEmail(value) {
  return value.trim().toLowerCase();
}

module.exports = {
  isLatitude,
  isLongitude,
  isNonEmptyString,
  isPositiveInteger,
  isValidEmail,
  isValidImageUrl,
  isValidPassword,
  isUuid,
  normalizeEmail,
};
