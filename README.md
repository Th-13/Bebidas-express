# Bebidas Express

Backend em Node.js + TypeScript + Fastify para o marketplace Bebidas Express.

## Requisitos

- Node.js 20+
- PostgreSQL 15+
- Docker + Docker Compose (opcional)

## Configuração local

1. Copie `.env.example` para `.env`.
2. Ajuste as variáveis de ambiente.
3. Inicie o banco:
   `docker compose up -d db`
4. Rode as migrações:
   `npm run db:migrate`
5. Inicie o app:
   `npm run dev`

## Scripts

- `npm run dev`
- `npm run build`
- `npm run typecheck`
- `npm run lint`
- `npm run test`
- `npm run db:migrate`
- `npm run db:seed`

## Segurança

- nunca commitar `.env`
- cookies `httpOnly` e CSRF em produção
- usar `NUMERIC(12,2)` para valores monetários
- não armazenar dados de cartão no servidor
