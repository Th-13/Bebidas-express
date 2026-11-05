import { randomBytes, createHash } from 'node:crypto';
import { eq, and, isNull } from 'drizzle-orm';
import { SignJWT, jwtVerify } from 'jose';
import * as argon2 from 'argon2';
import { db } from '../../config/db.js';
import { env } from '../../config/env.js';
import { emailTokens, loginAttempts, refreshTokens, usuarios } from '../../db/schema.js';

const JWT_SECRET = new TextEncoder().encode(env.JWT_SECRET);

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return argon2.verify(hash, password);
}

export function createCsrfToken(): string {
  return randomBytes(18).toString('hex');
}

export function toTokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function createAccessToken(userId: string, perfil: string): Promise<string> {
  return new SignJWT({ sub: userId, perfil })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(JWT_SECRET);
}

export async function createRefreshToken(userId: string): Promise<string> {
  const token = randomBytes(48).toString('hex');
  const hash = toTokenHash(token);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30);

  await db.insert(refreshTokens).values({
    usuarioId: userId,
    tokenHash: hash,
    expiresAt,
  });

  return token;
}

export async function verifyAccessToken(token: string): Promise<{ sub: string; perfil: string }> {
  const { payload } = await jwtVerify(token, JWT_SECRET);
  return {
    sub: String(payload.sub),
    perfil: String(payload.perfil ?? 'CONSUMIDOR'),
  };
}

export async function registerUser(payload: { nome: string; email: string; senha: string; perfil: 'CONSUMIDOR' | 'COMERCIANTE'; }) {
  const existing = await db.query.usuarios.findFirst({ where: eq(usuarios.email, payload.email) });
  if (existing) {
    throw new Error('E-mail já cadastrado.');
  }

  const senhaHash = await hashPassword(payload.senha);

  const [user] = await db.insert(usuarios).values({
    nome: payload.nome,
    email: payload.email,
    senhaHash,
    perfil: payload.perfil,
    emailVerificado: false,
  }).returning({ id: usuarios.id, nome: usuarios.nome, email: usuarios.email, perfil: usuarios.perfil });

  const accessToken = await createAccessToken(user.id, user.perfil);
  const refreshToken = await createRefreshToken(user.id);

  return {
    user,
    accessToken,
    refreshToken,
    csrfToken: createCsrfToken(),
  };
}

export async function loginUser(payload: { email: string; senha: string }) {
  const user = await db.query.usuarios.findFirst({ where: eq(usuarios.email, payload.email) });
  if (!user) {
    throw new Error('Credenciais inválidas.');
  }

  if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
    throw new Error('Conta temporariamente bloqueada.');
  }

  const isValid = await verifyPassword(payload.senha, user.senhaHash);
  if (!isValid) {
    const nextFailures = Number(user.failedLoginCount ?? 0) + 1;
    const lockoutUntil = nextFailures >= 5 ? new Date(Date.now() + 1000 * 60 * 10) : null;
    await db.update(usuarios).set({
      failedLoginCount: nextFailures,
      lockedUntil: lockoutUntil,
    }).where(eq(usuarios.id, user.id));

    await db.insert(loginAttempts).values({
      usuarioId: user.id,
      email: user.email,
      sucesso: false,
    });

    throw new Error(nextFailures >= 5 ? 'Conta temporariamente bloqueada por excesso de tentativas.' : 'Credenciais inválidas.');
  }

  await db.update(usuarios).set({
    failedLoginCount: 0,
    lockedUntil: null,
  }).where(eq(usuarios.id, user.id));

  await db.insert(loginAttempts).values({
    usuarioId: user.id,
    email: user.email,
    sucesso: true,
  });

  const accessToken = await createAccessToken(user.id, user.perfil);
  const refreshToken = await createRefreshToken(user.id);

  return {
    user: {
      id: user.id,
      nome: user.nome,
      email: user.email,
      perfil: user.perfil,
      emailVerificado: user.emailVerificado,
    },
    accessToken,
    refreshToken,
    csrfToken: createCsrfToken(),
  };
}

export async function refreshSession(refreshToken: string) {
  const hashed = toTokenHash(refreshToken);
  const token = await db.query.refreshTokens.findFirst({
    where: and(eq(refreshTokens.tokenHash, hashed), isNull(refreshTokens.revokedAt)),
  });

  if (!token || new Date(token.expiresAt).getTime() < Date.now()) {
    throw new Error('Sessão expirada.');
  }

  const user = await db.query.usuarios.findFirst({ where: eq(usuarios.id, token.usuarioId) });
  if (!user) {
    throw new Error('Usuário não encontrado.');
  }

  const accessToken = await createAccessToken(user.id, user.perfil);
  return {
    accessToken,
    user: {
      id: user.id,
      nome: user.nome,
      email: user.email,
      perfil: user.perfil,
    },
  };
}

export async function revokeRefreshToken(refreshToken: string) {
  const hashed = toTokenHash(refreshToken);
  await db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.tokenHash, hashed));
}

export async function createEmailToken(usuarioId: string, finalidade: 'verify' | 'reset') {
  const token = randomBytes(32).toString('hex');
  const hashed = toTokenHash(token);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24);

  await db.insert(emailTokens).values({
    usuarioId,
    finalidade,
    tokenHash: hashed,
    expiresAt,
  });

  return token;
}
