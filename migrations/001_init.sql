CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE perfil_enum AS ENUM ('CONSUMIDOR', 'COMERCIANTE', 'ADMIN');
CREATE TYPE loja_tipo_enum AS ENUM ('ADEGA', 'DISTRIBUIDORA', 'CONVENIENCIA');
CREATE TYPE status_pedido_enum AS ENUM ('RECEBIDO', 'PAGO', 'EM_PREPARACAO', 'SAIU_PARA_ENTREGA', 'ENTREGUE', 'CANCELADO', 'EXPIRADO');
CREATE TYPE status_pagamento_enum AS ENUM ('PENDENTE', 'APROVADO', 'REJEITADO', 'CANCELADO', 'EXPIRADO');

CREATE TABLE regioes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome VARCHAR(80) NOT NULL,
  uf VARCHAR(2) NOT NULL,
  cidade VARCHAR(100) NOT NULL,
  ativa BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE feature_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chave VARCHAR(80) NOT NULL UNIQUE,
  valor BOOLEAN NOT NULL DEFAULT FALSE,
  descricao TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE usuarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  perfil perfil_enum NOT NULL,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  senha_hash VARCHAR(255) NOT NULL,
  email_verificado BOOLEAN NOT NULL DEFAULT FALSE,
  gateway_customer_id VARCHAR(120),
  status VARCHAR(20) NOT NULL DEFAULT 'ATIVO',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE lojas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL UNIQUE,
  regiao_id UUID NOT NULL,
  tipo loja_tipo_enum NOT NULL,
  nome_fantasia VARCHAR(120) NOT NULL,
  cnpj VARCHAR(14) NOT NULL UNIQUE,
  descricao TEXT,
  logo_url TEXT,
  banner_url TEXT,
  cor_primaria VARCHAR(7),
  taxa_entrega NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (taxa_entrega >= 0),
  comissao_percentual NUMERIC(5,2) NOT NULL DEFAULT 10.00 CHECK (comissao_percentual >= 0),
  raio_entrega_km INTEGER NOT NULL DEFAULT 10 CHECK (raio_entrega_km > 0),
  verificada BOOLEAN NOT NULL DEFAULT FALSE,
  ativa BOOLEAN NOT NULL DEFAULT FALSE,
  onboarding_pagamento BOOLEAN NOT NULL DEFAULT FALSE,
  regiao_ativa BOOLEAN NOT NULL DEFAULT FALSE,
  horario_abertura VARCHAR(5),
  horario_fechamento VARCHAR(5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_loja_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
  CONSTRAINT fk_loja_regiao FOREIGN KEY (regiao_id) REFERENCES regioes(id)
);

CREATE TABLE categorias (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(40) NOT NULL UNIQUE,
  nome VARCHAR(60) NOT NULL,
  ordem INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE produtos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loja_id UUID NOT NULL,
  categoria_id INTEGER NOT NULL,
  nome VARCHAR(120) NOT NULL,
  descricao TEXT,
  preco NUMERIC(12,2) NOT NULL CHECK (preco > 0),
  estoque_total INTEGER NOT NULL DEFAULT 0 CHECK (estoque_total >= 0),
  imagem_url TEXT,
  alcoolico BOOLEAN NOT NULL DEFAULT FALSE,
  idade_restrita BOOLEAN NOT NULL DEFAULT FALSE,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_produto_loja FOREIGN KEY (loja_id) REFERENCES lojas(id),
  CONSTRAINT fk_produto_categoria FOREIGN KEY (categoria_id) REFERENCES categorias(id)
);

CREATE TABLE enderecos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID,
  loja_id UUID,
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('USUARIO', 'LOJA', 'ENTREGA')),
  cep VARCHAR(8),
  logradouro VARCHAR(200) NOT NULL,
  numero VARCHAR(20),
  bairro VARCHAR(80),
  cidade VARCHAR(100) NOT NULL,
  estado VARCHAR(2) NOT NULL,
  latitude NUMERIC(10,7),
  longitude NUMERIC(10,7),
  complemento VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((usuario_id IS NOT NULL) OR (loja_id IS NOT NULL))
);

CREATE TABLE pedidos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id UUID NOT NULL,
  loja_id UUID NOT NULL,
  status status_pedido_enum NOT NULL DEFAULT 'RECEBIDO',
  subtotal_produtos NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (subtotal_produtos >= 0),
  taxa_entrega NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (taxa_entrega >= 0),
  valor_total NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (valor_total >= 0),
  comissao_percentual NUMERIC(5,2) NOT NULL DEFAULT 10.00 CHECK (comissao_percentual >= 0),
  valor_comissao NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (valor_comissao >= 0),
  valor_repasse NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (valor_repasse >= 0),
  codigo_entrega VARCHAR(4),
  endereco_entrega_id UUID,
  observacoes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_pedido_cliente FOREIGN KEY (cliente_id) REFERENCES usuarios(id),
  CONSTRAINT fk_pedido_loja FOREIGN KEY (loja_id) REFERENCES lojas(id)
);

CREATE TABLE itens_pedido (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id UUID NOT NULL,
  produto_id UUID NOT NULL,
  quantidade INTEGER NOT NULL CHECK (quantidade > 0),
  preco_unitario NUMERIC(12,2) NOT NULL CHECK (preco_unitario >= 0),
  subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_item_pedido FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
  CONSTRAINT fk_item_produto FOREIGN KEY (produto_id) REFERENCES produtos(id)
);

CREATE TABLE pagamentos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id UUID NOT NULL UNIQUE,
  gateway VARCHAR(40) NOT NULL,
  provider_payment_id VARCHAR(120),
  status status_pagamento_enum NOT NULL DEFAULT 'PENDENTE',
  metodo VARCHAR(20) NOT NULL CHECK (metodo IN ('PIX', 'CARTAO')),
  valor NUMERIC(12,2) NOT NULL CHECK (valor >= 0),
  taxa_gateway NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (taxa_gateway >= 0),
  gateway_customer_id VARCHAR(120),
  aprovado_em TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_pagamento_pedido FOREIGN KEY (pedido_id) REFERENCES pedidos(id)
);

CREATE TABLE movimentacoes_estoque (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  produto_id UUID NOT NULL,
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('ENTRADA', 'RESERVA', 'BAIXA', 'CANCELAMENTO', 'EXPIRACAO')),
  quantidade INTEGER NOT NULL CHECK (quantidade != 0),
  motivo VARCHAR(50) NOT NULL,
  referencia VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_movimentacao_produto FOREIGN KEY (produto_id) REFERENCES produtos(id)
);

CREATE TABLE eventos_pedido (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id UUID NOT NULL,
  status_anterior VARCHAR(30),
  status_novo VARCHAR(30) NOT NULL,
  detalhe TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_evento_pedido FOREIGN KEY (pedido_id) REFERENCES pedidos(id)
);

CREATE TABLE chamados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL,
  pedido_id UUID,
  tipo VARCHAR(40) NOT NULL CHECK (tipo IN ('SUPORTE', 'DEVOLUCAO', 'PROBLEMA_ENTREGA')),
  assunto VARCHAR(160) NOT NULL,
  mensagem TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ABERTO' CHECK (status IN ('ABERTO', 'EM_ATENDIMENTO', 'RESOLVIDO', 'FECHADO')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_chamado_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
  CONSTRAINT fk_chamado_pedido FOREIGN KEY (pedido_id) REFERENCES pedidos(id)
);
