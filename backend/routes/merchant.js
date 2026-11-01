const crypto = require('node:crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const { pool, withTransaction } = require('../db');
const { asyncHandler } = require('../lib/async-handler');
const { canTransitionOrder } = require('../lib/order-status');
const {
  isNonEmptyString,
  isPositiveInteger,
  isUuid,
  isValidImageUrl,
} = require('../lib/validation');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth, requireRole('lojista'));

const deliveryCodeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Muitas tentativas de confirmação. Aguarde alguns minutos.' },
});

async function findStoreId(userId) {
  const { rows } = await pool.query(
    'SELECT id FROM lojas WHERE usuario_id = $1 AND ativo = true',
    [userId],
  );
  return rows[0]?.id || null;
}

function validPrice(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 1_000_000;
}

router.get('/produtos', asyncHandler(async (req, res) => {
  const storeId = await findStoreId(req.user.sub);
  if (!storeId) return res.status(404).json({ error: 'Loja não encontrada.' });

  const { rows } = await pool.query(
    `SELECT id, nome, descricao, categoria, preco, estoque, imagem_url, ativo, atualizado_em
     FROM produtos
     WHERE loja_id = $1
     ORDER BY nome`,
    [storeId],
  );
  return res.json({ produtos: rows });
}));

router.post('/produtos', asyncHandler(async (req, res) => {
  const {
    nome,
    descricao = '',
    categoria = 'outros',
    preco,
    estoque = 0,
    imagem_url: imageUrl = null,
  } = req.body;

  if (!isNonEmptyString(nome, 120) || nome.trim().length < 2
    || typeof descricao !== 'string' || descricao.length > 500
    || !['cervejas', 'destilados', 'vinhos', 'sem_alcool', 'outros'].includes(categoria)
    || !validPrice(preco)
    || !Number.isInteger(estoque) || estoque < 0 || estoque > 100_000
    || !isValidImageUrl(imageUrl)) {
    return res.status(400).json({ error: 'Confira nome, descrição, preço, estoque e imagem do produto.' });
  }

  const storeId = await findStoreId(req.user.sub);
  if (!storeId) return res.status(404).json({ error: 'Loja não encontrada.' });

  const { rows } = await pool.query(
    `INSERT INTO produtos (loja_id, nome, descricao, categoria, preco, estoque, imagem_url)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, nome, descricao, categoria, preco, estoque, imagem_url, ativo`,
    [storeId, nome.trim(), descricao.trim(), categoria, preco, estoque, imageUrl || null],
  );
  return res.status(201).json({ produto: rows[0] });
}));

router.patch('/produtos/:id', asyncHandler(async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(400).json({ error: 'Produto inválido.' });

  const allowedFields = new Set(['nome', 'descricao', 'categoria', 'preco', 'estoque', 'imagem_url', 'ativo']);
  const fields = Object.keys(req.body);
  if (fields.length === 0 || fields.some((field) => !allowedFields.has(field))) {
    return res.status(400).json({ error: 'Informe apenas campos válidos para atualizar.' });
  }

  const values = [];
  const updates = [];
  for (const field of fields) {
    const value = req.body[field];
    if (field === 'nome' && (!isNonEmptyString(value, 120) || value.trim().length < 2)) {
      return res.status(400).json({ error: 'Informe um nome válido.' });
    }
    if (field === 'descricao' && (typeof value !== 'string' || value.length > 500)) {
      return res.status(400).json({ error: 'A descrição deve ter até 500 caracteres.' });
    }
    if (field === 'categoria' && !['cervejas', 'destilados', 'vinhos', 'sem_alcool', 'outros'].includes(value)) {
      return res.status(400).json({ error: 'Selecione uma categoria válida.' });
    }
    if (field === 'preco' && !validPrice(value)) {
      return res.status(400).json({ error: 'Informe um preço positivo válido.' });
    }
    if (field === 'estoque' && (!Number.isInteger(value) || value < 0 || value > 100_000)) {
      return res.status(400).json({ error: 'Informe um estoque inteiro entre 0 e 100000.' });
    }
    if (field === 'imagem_url' && !isValidImageUrl(value)) {
      return res.status(400).json({ error: 'A imagem deve usar uma URL HTTP ou HTTPS válida.' });
    }
    if (field === 'ativo' && typeof value !== 'boolean') {
      return res.status(400).json({ error: 'O campo ativo deve ser verdadeiro ou falso.' });
    }

    values.push(
      field === 'nome' || field === 'descricao'
        ? value.trim()
        : field === 'imagem_url' && value === ''
          ? null
          : value,
    );
    updates.push(`${field} = $${values.length}`);
  }
  updates.push('atualizado_em = now()');

  const storeId = await findStoreId(req.user.sub);
  if (!storeId) return res.status(404).json({ error: 'Loja não encontrada.' });

  values.push(req.params.id, storeId);
  const { rows } = await pool.query(
    `UPDATE produtos
     SET ${updates.join(', ')}
     WHERE id = $${values.length - 1} AND loja_id = $${values.length}
     RETURNING id, nome, descricao, categoria, preco, estoque, imagem_url, ativo, atualizado_em`,
    values,
  );
  if (!rows[0]) return res.status(404).json({ error: 'Produto não encontrado nesta loja.' });
  return res.json({ produto: rows[0] });
}));

router.get('/pedidos', asyncHandler(async (req, res) => {
  const storeId = await findStoreId(req.user.sub);
  if (!storeId) return res.status(404).json({ error: 'Loja não encontrada.' });

  const { rows } = await pool.query(
    `SELECT
       p.id,
       p.status,
       p.total,
       p.criado_em,
       u.nome AS cliente_nome,
       COALESCE(
         json_agg(
           json_build_object(
             'nome', pr.nome,
             'quantidade', pi.quantidade,
             'preco_unitario', pi.preco_unitario
           ) ORDER BY pr.nome
         ) FILTER (WHERE pi.id IS NOT NULL),
         '[]'::json
       ) AS itens
     FROM pedidos p
     JOIN usuarios u ON u.id = p.cliente_id
     LEFT JOIN pedido_itens pi ON pi.pedido_id = p.id
     LEFT JOIN produtos pr ON pr.id = pi.produto_id
     WHERE p.loja_id = $1
     GROUP BY p.id, u.id
     ORDER BY p.criado_em DESC
     LIMIT 100`,
    [storeId],
  );
  return res.json({ pedidos: rows });
}));

router.put('/pedidos/:id/status', deliveryCodeLimiter, asyncHandler(async (req, res) => {
  const { status, codigo_seguranca: code } = req.body;
  if (!isUuid(req.params.id)
    || !['em_preparacao', 'saiu_para_entrega', 'entregue', 'cancelado'].includes(status)) {
    return res.status(400).json({ error: 'Informe um pedido e um status válidos.' });
  }

  const storeId = await findStoreId(req.user.sub);
  if (!storeId) return res.status(404).json({ error: 'Loja não encontrada.' });

  const order = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT id, status, codigo_seguranca
       FROM pedidos
       WHERE id = $1 AND loja_id = $2
       FOR UPDATE`,
      [req.params.id, storeId],
    );
    const current = rows[0];
    if (!current) {
      const error = new Error('Pedido não encontrado nesta loja.');
      error.status = 404;
      throw error;
    }
    if (!canTransitionOrder(current.status, status)) {
      const error = new Error('Esta mudança de status não é permitida.');
      error.status = 409;
      throw error;
    }
    if (status === 'entregue') {
      if (typeof code !== 'string' || !/^\d{4}$/.test(code)
        || !crypto.timingSafeEqual(Buffer.from(code), Buffer.from(current.codigo_seguranca))) {
        const error = new Error('O código de retirada não confere.');
        error.status = 400;
        throw error;
      }
    }

    if (status === 'cancelado') {
      await client.query(
        `UPDATE produtos p
         SET estoque = p.estoque + pi.quantidade, atualizado_em = now()
         FROM pedido_itens pi
         WHERE pi.pedido_id = $1 AND p.id = pi.produto_id`,
        [current.id],
      );
    }

    const updated = await client.query(
      `UPDATE pedidos
       SET status = $1, atualizado_em = now()
       WHERE id = $2
       RETURNING id, status, total, criado_em, atualizado_em`,
      [status, current.id],
    );
    return updated.rows[0];
  });

  return res.json({ pedido: order });
}));

module.exports = router;
