require('dotenv').config();

const path = require('node:path');
const cors = require('cors');
const express = require('express');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const { pool } = require('./db');
const authRoutes = require('./routes/auth');
const customerRoutes = require('./routes/customer');
const merchantRoutes = require('./routes/merchant');

const app = express();
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
);

app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
}));
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    const error = new Error('Origem não autorizada.');
    error.status = 403;
    return callback(error);
  },
}));
app.use(express.json({ limit: '20kb', strict: true }));

const authenticationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' },
});
const orderLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Limite de pedidos atingido. Tente novamente mais tarde.' },
});

app.use('/api/auth/cadastro', authenticationLimiter);
app.use('/api/auth/login', authenticationLimiter);
app.use('/api/cliente/pedido', orderLimiter);
app.use('/api/auth', authRoutes.router);
app.use('/api/cliente', customerRoutes);
app.use('/api/lojista', merchantRoutes);

app.get('/api/health', async (req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch (error) {
    next(error);
  }
});

app.use(express.static(path.join(__dirname, '..', 'frontend'), {
  extensions: ['html'],
  maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0,
}));

app.use((req, res) => {
  res.status(404).json({ error: 'Rota não encontrada.' });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600
    ? error.status
    : error.type === 'entity.too.large'
      ? 413
      : error.type === 'entity.parse.failed'
        ? 400
        : 500;

  if (status >= 500) console.error('Erro não tratado na API:', error);
  const message = status === 413
    ? 'A requisição excede o tamanho permitido.'
    : status === 400 && error.type === 'entity.parse.failed'
      ? 'O corpo da requisição não contém JSON válido.'
      : status === 403
        ? 'Origem não autorizada.'
        : status >= 500
          ? 'Não foi possível concluir a solicitação.'
          : error.message;

  return res.status(status).json({ error: message });
});

async function start() {
  if (!process.env.DATABASE_URL) {
    throw new Error('Configure DATABASE_URL no arquivo backend/.env antes de iniciar.');
  }
  if (typeof process.env.JWT_SECRET !== 'string' || process.env.JWT_SECRET.length < 32) {
    throw new Error('Configure JWT_SECRET com pelo menos 32 caracteres em backend/.env.');
  }

  await pool.query('SELECT PostGIS_Full_Version()');
  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT precisa ser um número entre 1 e 65535.');
  }

  return app.listen(port, () => {
    console.log(`Bebida Express disponível em http://localhost:${port}`);
  });
}

if (require.main === module) {
  start().catch((error) => {
    console.error('Não foi possível iniciar o Bebida Express:', error.message);
    process.exitCode = 1;
  });
}

module.exports = { app, start };
