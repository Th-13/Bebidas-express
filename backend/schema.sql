CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS usuarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome VARCHAR(100) NOT NULL CHECK (length(trim(nome)) >= 2),
    email VARCHAR(254) NOT NULL UNIQUE,
    senha_hash TEXT NOT NULL,
    tipo_usuario VARCHAR(10) NOT NULL CHECK (tipo_usuario IN ('cliente', 'lojista')),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS lojas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE RESTRICT,
    nome_fantasia VARCHAR(120) NOT NULL CHECK (length(trim(nome_fantasia)) >= 2),
    endereco VARCHAR(240) NOT NULL,
    coordenadas GEOMETRY(Point, 4326) NOT NULL,
    raio_entrega_km NUMERIC(5, 2) NOT NULL DEFAULT 10 CHECK (raio_entrega_km > 0 AND raio_entrega_km <= 100),
    ativo BOOLEAN NOT NULL DEFAULT true,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS lojas_coordenadas_geog_gix
    ON lojas USING GIST ((coordenadas::geography));

CREATE TABLE IF NOT EXISTS produtos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loja_id UUID NOT NULL REFERENCES lojas(id) ON DELETE RESTRICT,
    nome VARCHAR(120) NOT NULL CHECK (length(trim(nome)) >= 2),
    descricao VARCHAR(500) NOT NULL DEFAULT '',
    categoria VARCHAR(20) NOT NULL DEFAULT 'outros'
        CHECK (categoria IN ('cervejas', 'destilados', 'vinhos', 'sem_alcool', 'outros')),
    preco NUMERIC(10, 2) NOT NULL CHECK (preco > 0),
    estoque INTEGER NOT NULL DEFAULT 0 CHECK (estoque >= 0),
    imagem_url TEXT,
    ativo BOOLEAN NOT NULL DEFAULT true,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS produtos_loja_ativo_idx ON produtos (loja_id, ativo);

CREATE TABLE IF NOT EXISTS pedidos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cliente_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    loja_id UUID NOT NULL REFERENCES lojas(id) ON DELETE RESTRICT,
    status VARCHAR(24) NOT NULL DEFAULT 'recebido'
        CHECK (status IN ('recebido', 'em_preparacao', 'saiu_para_entrega', 'entregue', 'cancelado')),
    total NUMERIC(10, 2) NOT NULL CHECK (total > 0),
    codigo_seguranca VARCHAR(4) NOT NULL CHECK (codigo_seguranca ~ '^[0-9]{4}$'),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pedidos_cliente_criado_idx ON pedidos (cliente_id, criado_em DESC);
CREATE INDEX IF NOT EXISTS pedidos_loja_status_criado_idx ON pedidos (loja_id, status, criado_em DESC);

CREATE TABLE IF NOT EXISTS pedido_itens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pedido_id UUID NOT NULL REFERENCES pedidos(id) ON DELETE RESTRICT,
    produto_id UUID NOT NULL REFERENCES produtos(id) ON DELETE RESTRICT,
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    preco_unitario NUMERIC(10, 2) NOT NULL CHECK (preco_unitario > 0),
    UNIQUE (pedido_id, produto_id)
);

CREATE INDEX IF NOT EXISTS pedido_itens_pedido_idx ON pedido_itens (pedido_id);
