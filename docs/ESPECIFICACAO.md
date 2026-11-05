# Especificação do Back End — Bebidas Express

Este documento consolida as regras da Fase 1 e serve como referência para a implementação do backend.

## Regras gerais

- Nome comercial: Bebidas Express.
- Marketplace multi-loja com RBAC para consumidor, lojista e admin.
- Sessões por cookies httpOnly, com CSRF.
- Preço, taxa, comissão e repasse calculados no servidor em centavos.
- Estoque reservado e devolvido atomicamente.
- Gateway com checkout hospedado; nunca receber dados de cartão no servidor.
- E-mail verificado obrigatório para finalizar pedido e publicar produtos.

## Módulos iniciais

- Auth
- Lojas
- Produtos
- Pedidos
- Pagamentos
- Endereços
- Suporte e chamados
- Admin e financeiro

## Projeto e infraestrutura

- Node.js 20+
- TypeScript estrito
- Fastify
- Zod
- Drizzle ORM + Postgres
- Docker + Docker Compose
- Vitest + Supertest

## Observação

Esta etapa inicial estrutura o projeto, a camada de configuração, migrations, schema e seed mínimos, preparando o caminho para a implementação das etapas de autenticação, lojas, pedidos e pagamentos.
