import type { FastifyInstance } from 'fastify';
import { loginSchema, refreshSchema, registerSchema } from './auth.schema.js';
import { createEmailToken, loginUser, refreshSession, registerUser, revokeRefreshToken } from './auth.service.js';

export async function authRoutes(app: FastifyInstance) {
  app.post('/api/auth/register', async (request, reply) => {
    const body = registerSchema.parse(request.body);
    const result = await registerUser({
      nome: body.nome,
      email: body.email,
      senha: body.senha,
      perfil: body.perfil,
    });

    reply.setCookie('session', result.accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: false,
    });
    reply.setCookie('refresh_token', result.refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: false,
    });
    reply.setCookie('be_csrf', result.csrfToken, {
      httpOnly: false,
      sameSite: 'lax',
      path: '/',
      secure: false,
    });

    await createEmailToken(result.user.id, 'verify');

    return {
      user: result.user,
      csrfToken: result.csrfToken,
    };
  });

  app.post('/api/auth/login', async (request, reply) => {
    const body = loginSchema.parse(request.body);
    const result = await loginUser(body);

    reply.setCookie('session', result.accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: false,
    });
    reply.setCookie('refresh_token', result.refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: false,
    });
    reply.setCookie('be_csrf', result.csrfToken, {
      httpOnly: false,
      sameSite: 'lax',
      path: '/',
      secure: false,
    });

    return {
      user: result.user,
      csrfToken: result.csrfToken,
    };
  });

  app.post('/api/auth/refresh', async (request, reply) => {
    const body = refreshSchema.parse(request.body);
    const result = await refreshSession(body.refreshToken);
    reply.setCookie('session', result.accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: false,
    });
    return { user: result.user };
  });

  app.post('/api/auth/logout', async (request, reply) => {
    const refreshToken = request.cookies.refresh_token as string | undefined;
    if (refreshToken) {
      await revokeRefreshToken(refreshToken);
    }

    reply.clearCookie('session', { path: '/' });
    reply.clearCookie('refresh_token', { path: '/' });
    reply.clearCookie('be_csrf', { path: '/' });

    return { ok: true };
  });

  app.get('/api/auth/me', async (request) => {
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new Error('Sessão não autenticada.');
    }

    const token = authHeader.replace('Bearer ', '');
    const payload = await import('./auth.service.js').then((module) => module.verifyAccessToken(token));
    return { user: { id: payload.sub, perfil: payload.perfil } };
  });
}
