const crypto = require('node:crypto');
const express = require('express');
const { pool, withTransaction } = require('../db');
const { asyncHandler } = require('../lib/async-handler');
const {
  isLatitude,
  isLongitude,
  isPositiveInteger,
  isUuid,
} = require('../lib/validation');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth, requireRole('cliente'));

router.get('/procurar-adegas', asyncHandler(async (req, res) => {
  const { lat, lon } = req.query;

  if (lat === undefined || lon === undefined || !isLatitude(lat) || !isLongitude(lon)) {
    return res.status(400).json({ error: 'Informe latitude e longitude válidas.' });
  }

  const { rows } = await pool.query(
    `SELECT
       l.id,
       l.nome_fantasia,
       l.endereco,
       l.raio_entrega_km,
       ST_Distance(
         l.coordenadas::geography,
         ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
       ) / 1000 AS distancia_km,
       COALESCE(
         json_agg(
           json_build_object(
             'id', p.id,
             'nome', p.nome,
             'descricao', p.descricao,
             'categoria', p.categoria,
             'preco', p.preco,
             'estoque', p.estoque,
             'imagem_url', p.imagem_url
           ) ORDER BY p.nome
         ) FILTER (WHERE p.id IS NOT NULL),
         '[]'::json
       ) AS produtos
     FROM lojas l
     LEFT JOIN produtos p ON p.loja_id = l.id AND p.ativo = true AND p.estoque > 0
     WHERE l.ativo = true
       AND ST_DWithin(
         l.coordenadas::geography,
         ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
         l.raio_entrega_km * 1000
       )
     GROUP BY l.id
     ORDER BY distancia_km, l.nome_fantasia`,
    [Number(lon), Number(lat)],
  );

  return res.json({ lojas: rows });
}));

router.get('/pedidos', asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT
       p.id,
       p.status,
       p.total,
       p.codigo_seguranca,
       p.criado_em,
       l.nome_fantasia,
       COALESCE(
         json_agg(
           json_build_object(
             'produto_id', pi.produto_id,
             'nome', pr.nome,
             'quantidade', pi.quantidade,
             'preco_unitario', pi.preco_unitario
           ) ORDER BY pr.nome
         ) FILTER (WHERE pi.id IS NOT NULL),
         '[]'::json
       ) AS itens
     FROM pedidos p
     JOIN lojas l ON l.id = p.loja_id
     LEFT JOIN pedido_itens pi ON pi.pedido_id = p.id
     LEFT JOIN produtos pr ON pr.id = pi.produto_id
     WHERE p.cliente_id = $1
     GROUP BY p.id, l.id
     ORDER BY p.criado_em DESC
     LIMIT 50`,
    [req.user.sub],
  );

  return res.json({ pedidos: rows });
}));

router.post('/pedido', asyncHandler(async (req, res) => {
  const { storeId, items, latitude, longitude } = req.body;

  if (!isUuid(storeId) || !Array.isArray(items) || items.length < 1 || items.length > 30
    || !isLatitude(latitude) || !isLongitude(longitude)) {
    return res.status(400).json({ error: 'Confira a loja, a localização e os itens do pedido.' });
  }

  const quantities = new Map();
  for (const item of items) {
    if (!item || !isUuid(item.productId) || !isPositiveInteger(item.quantity, 100)) {
      return res.status(400).json({ error: 'Cada item precisa de um produto e uma quantidade válida.' });
    }
    quantities.set(item.productId, (quantities.get(item.productId) || 0) + item.quantity);
  }

  if ([...quantities.values()].some((quantity) => quantity > 100)) {
    return res.status(400).json({ error: 'A quantidade máxima por produto é 100.' });
  }

  const result = await withTransaction(async (client) => {
    const storeResult = await client.query(
      `SELECT id
       FROM lojas
       WHERE id = $1
         AND ativo = true
         AND ST_DWithin(
           coordenadas::geography,
           ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography,
           raio_entrega_km * 1000
         )`,
      [storeId, Number(longitude), Number(latitude)],
    );

    if (storeResult.rowCount === 0) {
      const error = new Error('Esta loja não entrega no local informado.');
      error.status = 422;
      throw error;
    }

    const productIds = [...quantities.keys()].sort();
    const productResult = await client.query(
      `SELECT id, nome, preco, estoque
       FROM produtos
       WHERE id = ANY($1::uuid[])
         AND loja_id = $2
         AND ativo = true
       ORDER BY id
       FOR UPDATE`,
      [productIds, storeId],
    );

    if (productResult.rowCount !== productIds.length) {
      const error = new Error('Um ou mais produtos não estão disponíveis nesta loja.');
      error.status = 422;
      throw error;
    }

    let totalCents = 0;
    for (const product of productResult.rows) {
      const quantity = quantities.get(product.id);
      if (product.estoque < quantity) {
        const error = new Error(`Estoque insuficiente para ${product.nome}.`);
        error.status = 409;
        throw error;
      }
      totalCents += Math.round(Number(product.preco) * 100) * quantity;
    }

    const code = String(crypto.randomInt(0, 10_000)).padStart(4, '0');
    const orderResult = await client.query(
      `INSERT INTO pedidos (cliente_id, loja_id, total, codigo_seguranca)
       VALUES ($1, $2, $3, $4)
       RETURNING id, status, total, codigo_seguranca, criado_em`,
      [req.user.sub, storeId, (totalCents / 100).toFixed(2), code],
    );

    for (const product of productResult.rows) {
      const quantity = quantities.get(product.id);
      await client.query(
        `UPDATE produtos
         SET estoque = estoque - $1, atualizado_em = now()
         WHERE id = $2 AND estoque >= $1`,
        [quantity, product.id],
      );
      await client.query(
        `INSERT INTO pedido_itens (pedido_id, produto_id, quantidade, preco_unitario)
         VALUES ($1, $2, $3, $4)`,
        [orderResult.rows[0].id, product.id, quantity, product.preco],
      );
    }

    return orderResult.rows[0];
  });

  return res.status(201).json({ pedido: result });
}));

module.exports = router;
