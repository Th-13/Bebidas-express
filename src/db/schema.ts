import { integer, jsonb, pgEnum, pgTable, serial, text, timestamp, uuid, varchar, boolean, numeric, primaryKey } from 'drizzle-orm/pg-core';

export const perfilEnum = pgEnum('perfil_enum', ['CONSUMIDOR', 'COMERCIANTE', 'ADMIN']);
export const lojaTipoEnum = pgEnum('loja_tipo_enum', ['ADEGA', 'DISTRIBUIDORA', 'CONVENIENCIA']);
export const statusPedidoEnum = pgEnum('status_pedido_enum', ['RECEBIDO', 'PAGO', 'EM_PREPARACAO', 'SAIU_PARA_ENTREGA', 'ENTREGUE', 'CANCELADO', 'EXPIRADO']);
export const statusPagamentoEnum = pgEnum('status_pagamento_enum', ['PENDENTE', 'APROVADO', 'REJEITADO', 'CANCELADO', 'EXPIRADO']);

export const regioes = pgTable('regioes', {
  id: uuid('id').primaryKey().defaultRandom(),
  nome: varchar('nome', { length: 80 }).notNull(),
  uf: varchar('uf', { length: 2 }).notNull(),
  cidade: varchar('cidade', { length: 100 }).notNull(),
  ativa: boolean('ativa').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const featureFlags = pgTable('feature_flags', {
  id: uuid('id').primaryKey().defaultRandom(),
  chave: varchar('chave', { length: 80 }).notNull().unique(),
  valor: boolean('valor').notNull().default(false),
  descricao: text('descricao'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const usuarios = pgTable('usuarios', {
  id: uuid('id').primaryKey().defaultRandom(),
  perfil: perfilEnum('perfil').notNull(),
  nome: varchar('nome', { length: 120 }).notNull(),
  email: varchar('email', { length: 254 }).notNull().unique(),
  senhaHash: varchar('senha_hash', { length: 255 }).notNull(),
  emailVerificado: boolean('email_verificado').notNull().default(false),
  gatewayCustomerId: varchar('gateway_customer_id', { length: 120 }),
  status: varchar('status', { length: 20 }).notNull().default('ATIVO'),
  failedLoginCount: integer('failed_login_count').notNull().default(0),
  lockedUntil: timestamp('locked_until', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const lojas = pgTable('lojas', {
  id: uuid('id').primaryKey().defaultRandom(),
  usuarioId: uuid('usuario_id').notNull().unique(),
  regioesId: uuid('regiao_id').notNull(),
  tipo: lojaTipoEnum('tipo').notNull(),
  nomeFantasia: varchar('nome_fantasia', { length: 120 }).notNull(),
  cnpj: varchar('cnpj', { length: 14 }).notNull().unique(),
  descricao: text('descricao'),
  logoUrl: text('logo_url'),
  bannerUrl: text('banner_url'),
  corPrimaria: varchar('cor_primaria', { length: 7 }),
  taxaEntrega: numeric('taxa_entrega', { precision: 12, scale: 2 }).notNull().default('0'),
  comissaoPercentual: numeric('comissao_percentual', { precision: 5, scale: 2 }).notNull().default('10.00'),
  raioEntregaKm: integer('raio_entrega_km').notNull().default(10),
  verificada: boolean('verificada').notNull().default(false),
  ativa: boolean('ativa').notNull().default(false),
  onboardingPagamento: boolean('onboarding_pagamento').notNull().default(false),
  regiaoAtiva: boolean('regiao_ativa').notNull().default(false),
  horarioAbertura: varchar('horario_abertura', { length: 5 }),
  horarioFechamento: varchar('horario_fechamento', { length: 5 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const categorias = pgTable('categorias', {
  id: serial('id').primaryKey(),
  slug: varchar('slug', { length: 40 }).notNull().unique(),
  nome: varchar('nome', { length: 60 }).notNull(),
  ordem: integer('ordem').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const produtos = pgTable('produtos', {
  id: uuid('id').primaryKey().defaultRandom(),
  lojaId: uuid('loja_id').notNull(),
  categoriaId: integer('categoria_id').notNull(),
  nome: varchar('nome', { length: 120 }).notNull(),
  descricao: text('descricao'),
  preco: numeric('preco', { precision: 12, scale: 2 }).notNull(),
  estoqueTotal: integer('estoque_total').notNull().default(0),
  imagemUrl: text('imagem_url'),
  alcoolico: boolean('alcoolico').notNull().default(false),
  idadeRestrita: boolean('idade_restrita').notNull().default(false),
  ativo: boolean('ativo').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const enderecos = pgTable('enderecos', {
  id: uuid('id').primaryKey().defaultRandom(),
  usuarioId: uuid('usuario_id'),
  lojaId: uuid('loja_id'),
  tipo: varchar('tipo', { length: 20 }).notNull(),
  cep: varchar('cep', { length: 8 }),
  logradouro: varchar('logradouro', { length: 200 }).notNull(),
  numero: varchar('numero', { length: 20 }),
  bairro: varchar('bairro', { length: 80 }),
  cidade: varchar('cidade', { length: 100 }).notNull(),
  estado: varchar('estado', { length: 2 }).notNull(),
  latitude: numeric('latitude', { precision: 10, scale: 7 }),
  longitude: numeric('longitude', { precision: 10, scale: 7 }),
  complemento: varchar('complemento', { length: 120 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const pedidos = pgTable('pedidos', {
  id: uuid('id').primaryKey().defaultRandom(),
  clienteId: uuid('cliente_id').notNull(),
  lojaId: uuid('loja_id').notNull(),
  status: statusPedidoEnum('status').notNull().default('RECEBIDO'),
  subtotalProdutos: numeric('subtotal_produtos', { precision: 12, scale: 2 }).notNull().default('0'),
  taxaEntrega: numeric('taxa_entrega', { precision: 12, scale: 2 }).notNull().default('0'),
  valorTotal: numeric('valor_total', { precision: 12, scale: 2 }).notNull().default('0'),
  comissaoPercentual: numeric('comissao_percentual', { precision: 5, scale: 2 }).notNull().default('10.00'),
  valorComissao: numeric('valor_comissao', { precision: 12, scale: 2 }).notNull().default('0'),
  valorRepasse: numeric('valor_repasse', { precision: 12, scale: 2 }).notNull().default('0'),
  codigoEntrega: varchar('codigo_entrega', { length: 4 }),
  enderecoEntregaId: uuid('endereco_entrega_id'),
  observacoes: text('observacoes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const itensPedido = pgTable('itens_pedido', {
  id: uuid('id').primaryKey().defaultRandom(),
  pedidoId: uuid('pedido_id').notNull(),
  produtoId: uuid('produto_id').notNull(),
  quantidade: integer('quantidade').notNull(),
  precoUnitario: numeric('preco_unitario', { precision: 12, scale: 2 }).notNull(),
  subtotal: numeric('subtotal', { precision: 12, scale: 2 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const pagamentos = pgTable('pagamentos', {
  id: uuid('id').primaryKey().defaultRandom(),
  pedidoId: uuid('pedido_id').notNull().unique(),
  gateway: varchar('gateway', { length: 40 }).notNull(),
  providerPaymentId: varchar('provider_payment_id', { length: 120 }),
  status: statusPagamentoEnum('status').notNull().default('PENDENTE'),
  metodo: varchar('metodo', { length: 20 }).notNull(),
  valor: numeric('valor', { precision: 12, scale: 2 }).notNull(),
  taxaGateway: numeric('taxa_gateway', { precision: 12, scale: 2 }).notNull().default('0'),
  gatewayCustomerId: varchar('gateway_customer_id', { length: 120 }),
  aprovadoEm: timestamp('aprovado_em', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const movimentacoesEstoque = pgTable('movimentacoes_estoque', {
  id: uuid('id').primaryKey().defaultRandom(),
  produtoId: uuid('produto_id').notNull(),
  tipo: varchar('tipo', { length: 20 }).notNull(),
  quantidade: integer('quantidade').notNull(),
  motivo: varchar('motivo', { length: 50 }).notNull(),
  referencia: varchar('referencia', { length: 120 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const eventosPedido = pgTable('eventos_pedido', {
  id: uuid('id').primaryKey().defaultRandom(),
  pedidoId: uuid('pedido_id').notNull(),
  statusAnterior: varchar('status_anterior', { length: 30 }),
  statusNovo: varchar('status_novo', { length: 30 }).notNull(),
  detalhe: text('detalhe'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const chamados = pgTable('chamados', {
  id: uuid('id').primaryKey().defaultRandom(),
  usuarioId: uuid('usuario_id').notNull(),
  pedidoId: uuid('pedido_id'),
  tipo: varchar('tipo', { length: 40 }).notNull(),
  assunto: varchar('assunto', { length: 160 }).notNull(),
  mensagem: text('mensagem').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('ABERTO'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const refreshTokens = pgTable('refresh_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  usuarioId: uuid('usuario_id').notNull(),
  tokenHash: varchar('token_hash', { length: 255 }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const emailTokens = pgTable('email_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  usuarioId: uuid('usuario_id').notNull(),
  finalidade: varchar('finalidade', { length: 30 }).notNull(),
  tokenHash: varchar('token_hash', { length: 255 }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const loginAttempts = pgTable('login_attempts', {
  id: uuid('id').primaryKey().defaultRandom(),
  usuarioId: uuid('usuario_id'),
  email: varchar('email', { length: 254 }).notNull(),
  sucesso: boolean('sucesso').notNull(),
  ipAddress: varchar('ip_address', { length: 45 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
