# ETAPA 0 — análise do front existente e plano do back end

## 1) Diagnóstico do front atual

O projeto atual está em uma pasta estática chamada `Bebidas.express` e contém um protótipo front-end em HTML/CSS/JS puro sem API real:

- `estrutura.html`: layout principal com autenticação, catálogo de lojas, carrinho, pedidos e painel do lojista.
- `Estilizaçao.css`: identidade visual do marketplace.
- `js.Interatividade`: script com estado local, demonstração em memória, uso de `localStorage`, filtros de loja e simulação de pedidos.

O front já apresenta os principais fluxos esperados para a Fase 1:

- autenticação de cliente e lojista
- busca por localização e listagem de lojas
- catálogo por categoria e busca por produto
- carrinho e subtotal
- pedidos por cliente e pedidos por loja
- cadastro de produtos pelo lojista

Mas o comportamento atual é apenas demonstrativo. Ainda não há:

- API REST com autenticação real
- persistência em banco
- cookies httpOnly + CSRF
- validação robusta com Zod
- regras de negócio do backend
- integração com gateway de pagamento
- controle de estoque transacional
- RBAC completo para consumidor, lojista e admin

## 2) Estrutura de pastas final proposta

A estrutura abaixo foi adaptada ao que já existe no repositório, preservando o front estático atual em `public/` ou na raiz e criando a base back end em `src/`.

```text
Bebidas.express/
├── public/                           # front estático servido pela mesma origem
│   ├── index.html                   # shell principal (ou manter a estrutura atual)
│   ├── css/
│   │   └── styles.css
│   ├── js/
│   │   └── app.js
│   └── assets/
├── src/
│   ├── config/
│   │   ├── env.ts
│   │   ├── app.ts
│   │   └── db.ts
│   ├── db/
│   │   ├── schema.ts
│   │   ├── migrations/
│   │   └── seed.ts
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.routes.ts
│   │   │   ├── auth.service.ts
│   │   │   └── auth.schema.ts
│   │   ├── lojas/
│   │   │   ├── lojas.routes.ts
│   │   │   ├── lojas.service.ts
│   │   │   └── lojas.schema.ts
│   │   ├── produtos/
│   │   │   ├── produtos.routes.ts
│   │   │   ├── produtos.service.ts
│   │   │   └── produtos.schema.ts
│   │   ├── pedidos/
│   │   │   ├── pedidos.routes.ts
│   │   │   ├── pedidos.service.ts
│   │   │   └── pedidos.schema.ts
│   │   ├── pagamentos/
│   │   │   ├── pagamentos.routes.ts
│   │   │   ├── provider.ts
│   │   │   └── pagamentos.schema.ts
│   │   ├── enderecos/
│   │   ├── chamados/
│   │   ├── admin/
│   │   └── financeiro/
│   ├── shared/
│   │   ├── errors/
│   │   ├── security/
│   │   ├── money/
│   │   └── geo/
│   ├── providers/
│   │   ├── payment-provider.ts
│   │   ├── storage-provider.ts
│   │   ├── email-provider.ts
│   │   ├── geocoding-provider.ts
│   │   └── asaas-provider.ts
│   ├── jobs/
│   │   ├── scheduler.ts
│   │   └── release-stock-job.ts
│   └── server.ts
├── tests/
│   ├── auth/
│   ├── lojas/
│   ├── produtos/
│   ├── pedidos/
│   ├── pagamentos/
│   └── helpers/
├── migrations/
│   ├── 001_init.sql
│   ├── 002_seed_regions.sql
│   └── ...
├── docker-compose.yml
├── Dockerfile
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── README.md
├── docs/
│   ├── PLANO.md
│   ├── ESPECIFICACAO.md
│   └── DIVERGENCIAS.md
└── public/ (ou raiz atual do front)   # legacy static demo retained temporarily
```

Observações:

- A pasta atual `Bebidas.express` é o ponto de entrada do front e deve ser mantida como front estático legado durante a migração.
- A API real deve ficar em `/api` e servir o mesmo front em `public/` ou na raiz, conforme a arquitetura definida na especificação.
- As rotas/serviços devem seguir o perfil RBAC e a API contract da especificação, sem inventar novos campos.

## 3) Schema SQL final da Fase 1

Abaixo, um esquema base que cobre a Fase 1 e atende às regras de negócio do documento. Ele está pensado para PostgreSQL 15+, com validações em SQL, `NUMERIC(12,2)` em valores monetários e composição por loja.

```sql
CREATE TABLE perfis (
  id SMALLSERIAL PRIMARY KEY,
  nome VARCHAR(30) NOT NULL UNIQUE CHECK (nome IN ('CONSUMIDOR', 'COMERCIANTE', 'ADMIN'))
);

CREATE TABLE usuarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  perfil_id SMALLINT NOT NULL REFERENCES perfis(id),
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  senha_hash VARCHAR(255) NOT NULL,
  email_verificado BOOLEAN NOT NULL DEFAULT FALSE,
  cpf VARCHAR(11) NULL,
  gateway_customer_id VARCHAR(120) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ATIVO' CHECK (status IN ('ATIVO', 'INATIVO', 'BLOQUEADO')),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE lojas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL UNIQUE REFERENCES usuarios(id),
  nome_fantasia VARCHAR(120) NOT NULL,
  razao_social VARCHAR(180) NULL,
  cnpj VARCHAR(14) NOT NULL UNIQUE,
  descricao TEXT,
  logo_url TEXT,
  banner_url TEXT,
  cor_primaria VARCHAR(7) NULL,
  email_contato VARCHAR(254) NULL,
  telefone VARCHAR(20) NULL,
  comissao_percentual NUMERIC(5,2) NOT NULL DEFAULT 10.00 CHECK (comissao_percentual >= 0),
  taxa_entrega NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (taxa_entrega >= 0),
  raio_entrega_km INTEGER NOT NULL DEFAULT 10 CHECK (raio_entrega_km > 0),
  verificada BOOLEAN NOT NULL DEFAULT FALSE,
  ativa BOOLEAN NOT NULL DEFAULT FALSE,
  onboarding_pagamento BOOLEAN NOT NULL DEFAULT FALSE,
  regiao_ativa BOOLEAN NOT NULL DEFAULT FALSE,
  horario_abertura TIME NULL,
  horario_fechamento TIME NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE enderecos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NULL REFERENCES usuarios(id),
  loja_id UUID NULL REFERENCES lojas(id),
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('USUARIO', 'LOJA', 'ENTREGA')),
  cep VARCHAR(8) NULL,
  logradouro VARCHAR(200) NOT NULL,
  numero VARCHAR(20) NULL,
  bairro VARCHAR(80) NULL,
  cidade VARCHAR(100) NOT NULL,
  estado CHAR(2) NOT NULL,
  latitude NUMERIC(10,7) NULL,
  longitude NUMERIC(10,7) NULL,
  complemento VARCHAR(120) NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((usuario_id IS NOT NULL) OR (loja_id IS NOT NULL))
);

CREATE TABLE categorias_produto (
  id SMALLSERIAL PRIMARY KEY,
  slug VARCHAR(40) NOT NULL UNIQUE,
  nome VARCHAR(60) NOT NULL,
  ordem SMALLINT NOT NULL DEFAULT 0
);

CREATE TABLE produtos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loja_id UUID NOT NULL REFERENCES lojas(id),
  categoria_id SMALLINT NOT NULL REFERENCES categorias_produto(id),
  nome VARCHAR(120) NOT NULL,
  descricao TEXT,
  preco NUMERIC(12,2) NOT NULL CHECK (preco > 0),
  estoque_total INTEGER NOT NULL DEFAULT 0 CHECK (estoque_total >= 0),
  imagem_url TEXT,
  alcoolico BOOLEAN NOT NULL DEFAULT FALSE,
  idade_restrita BOOLEAN NOT NULL DEFAULT FALSE,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE movimentacoes_estoque (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  produto_id UUID NOT NULL REFERENCES produtos(id),
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('ENTRADA', 'RESERVA', 'BAIXA', 'CANCELAMENTO', 'EXPIRACAO')),
  quantidade INTEGER NOT NULL CHECK (quantidade != 0),
  motivo VARCHAR(50) NOT NULL,
  referencia VARCHAR(120) NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE pedidos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id UUID NOT NULL REFERENCES usuarios(id),
  loja_id UUID NOT NULL REFERENCES lojas(id),
  status VARCHAR(30) NOT NULL CHECK (status IN ('RECEBIDO', 'PAGO', 'EM_PREPARACAO', 'SAIU_PARA_ENTREGA', 'ENTREGUE', 'CANCELADO', 'EXPIRADO')),
  subtotal_produtos NUMERIC(12,2) NOT NULL CHECK (subtotal_produtos >= 0),
  taxa_entrega NUMERIC(12,2) NOT NULL CHECK (taxa_entrega >= 0),
  valor_total NUMERIC(12,2) NOT NULL CHECK (valor_total >= 0),
  comissao_percentual NUMERIC(5,2) NOT NULL DEFAULT 10.00 CHECK (comissao_percentual >= 0),
  valor_comissao NUMERIC(12,2) NOT NULL CHECK (valor_comissao >= 0),
  valor_repasse NUMERIC(12,2) NOT NULL CHECK (valor_repasse >= 0),
  codigo_entrega CHAR(4) NULL,
  endereco_entrega_id UUID NULL REFERENCES enderecos(id),
  observacoes TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE itens_pedido (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id UUID NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  produto_id UUID NOT NULL REFERENCES produtos(id),
  quantidade INTEGER NOT NULL CHECK (quantidade > 0),
  preco_unitario NUMERIC(12,2) NOT NULL CHECK (preco_unitario >= 0),
  subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE pagamentos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id UUID NOT NULL UNIQUE REFERENCES pedidos(id),
  gateway VARCHAR(40) NOT NULL,
  provider_payment_id VARCHAR(120) NULL,
  status VARCHAR(30) NOT NULL CHECK (status IN ('PENDENTE', 'APROVADO', 'REJEITADO', 'CANCELADO', 'EXPIRADO')),
  metodo VARCHAR(20) NOT NULL CHECK (metodo IN ('PIX', 'CARTAO')),
  valor NUMERIC(12,2) NOT NULL CHECK (valor >= 0),
  taxa_gateway NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (taxa_gateway >= 0),
  gateway_customer_id VARCHAR(120) NULL,
  aprovado_em TIMESTAMPTZ NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE eventos_pedido (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id UUID NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  status_anterior VARCHAR(30) NULL,
  status_novo VARCHAR(30) NOT NULL,
  detalhe TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE chamados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES usuarios(id),
  pedido_id UUID NULL REFERENCES pedidos(id),
  tipo VARCHAR(40) NOT NULL CHECK (tipo IN ('SUPORTE', 'DEVOLUCAO', 'PROBLEMA_ENTREGA')),
  assunto VARCHAR(160) NOT NULL,
  mensagem TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ABERTO' CHECK (status IN ('ABERTO', 'EM_ATENDIMENTO', 'RESOLVIDO', 'FECHADO')),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

As regras obrigatórias a serem implementadas em SQL/persistência e no domínio:

- `preco`, `subtotal`, `valor_total`, `valor_comissao`, `valor_repasse` e `taxa_entrega` devem ser `NUMERIC(12,2)` e nunca float.
- cada pedido pertence a uma única loja
- o estoque deve ser atualizado em transação e registrar movimentação no mesmo bloco
- `codigo_entrega` deve ser gerado somente após aprovação do pagamento
- `codigo_seguranca` nunca deve ser devolvido ao lojista nem gravado em logs
- a app deve rejeitar campos desconhecidos via Zod
- a consulta e escrita devem usar parâmetros em vez de concatenação de SQL

## 4) Riscos e dúvidas em aberto

1. A integração real com asaas (ou outro gateway) pode exigir contratos e callbacks diferentes do POV do front. Fase 1 precisa ser compatível com checkout hospedado e split, mas a documentação do gateway precisa ser confirmada antes da etapa `g`.
2. O front atual não possui uma página administrativa real. A especificação exige um perfil ADMIN, mas o protótipo não modela esse fluxo. Isso precisa ser criado no front da seção 15 antes da implementação da API.
3. A regra de maioridade para álcool exige um mecanismo de verificação do cliente e não somente um aviso visual. O front atual não implementa esse fluxo, e a decisão precisa ser confirmada antes de codificar.
4. Há uma ambiguidade operacional sobre como a loja informa a entrega e a revisão de estoque quando o cliente cancela ou a ordem expira. Isso deve ser resolvido com um job agendado e uma política de idempotência.
5. O front usa `localStorage`. A especificação exige cookies `httpOnly` + proteção CSRF, então a migração para cookies exige atualização no front e na API.
6. Ainda não existe um contrato formal da API para os endpoints `/api` e para a resposta de erro. Isso precisa ser alinhado com o front antes de iniciar a implementação real.

## 5) Divergências entre o front atual e a especificação

1. Nome comercial: o front usa `BEBIDA EXPRESS`/`Bebida Express`, enquanto a especificação exige `Bebidas Express` padronizado.
2. Sessão: o JS usa `localStorage` para guardar token; a especificação exige cookies `httpOnly` e proteção CSRF.
3. Perfis: o prototype expõe apenas `cliente` e `lojista`; a especificação exige também o perfil `ADMIN` e a separação dos ambientes `/`, `/lojista` e `/admin`.
4. Pagamento: a tela não tem checkout do gateway e não trata `Pix` e `Cartão` como opções reais; a especificação exige pagamento online obrigatório e ausência de dados de cartão no servidor.
5. Verificação: a loja só aparece na busca se estiver verificada e ativa; o front atual não possui esse fluxo de onboarding/validação.
6. Estoque: o front trabalha em dados fictícios em memória, sem transação atômica nem registro de movimentação de estoque.
7. Produto: o formulário do lojista usa `imagem_url` em JS client-side, mas a especificação exige S3-compatível com processamento de imagens via `StorageProvider` e `sharp`.
8. Maioridade: o front mostra uma mensagem de 18+, mas não implementa qualquer verificação real de idade antes da compra de álcool.

## 6) Conclusão da ETAPA 0

O front atual é um protótipo visual funcional, mas ainda está em modo de demonstração e não atende à especificação de back end. O plano de implementação deve começar pela migração do front de demo para um app servido por API real em `/api`, com persistência em PostgreSQL, regras de autenticação e autorização, e controle transacional de estoque e pagamentos.

Aguardando aprovação para seguir com a ETAPA 1, uma etapa por vez, conforme o fluxo recomendado pelo prompt.
