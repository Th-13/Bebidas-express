import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import cookie from '@fastify/cookie';

export async function buildApp() {
  const app = Fastify({
    logger: true,
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
  });

  await app.register(cors, {
    origin: true,
    credentials: true,
  });

  await app.register(cookie, {
    secret: process.env.SESSION_SECRET ?? 'dev-secret-key-at-least-16',
  });

  app.get('/health', async () => ({ ok: true, service: 'bebidas-express' }));

  return app;
}
