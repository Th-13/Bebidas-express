const bcrypt = require('bcryptjs');
const express = require('express');
const jwt = require('jsonwebtoken');
const { pool, withTransaction } = require('../db');
const { asyncHandler } = require('../lib/async-handler');
const {
  isLatitude,
  isLongitude,
  isNonEmptyString,
  isValidEmail,
  isValidPassword,
  normalizeEmail,
} = require('../lib/validation');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function issueToken(user) {
  return jwt.sign(
    { role: user.tipo_usuario, name: user.nome },
    process.env.JWT_SECRET,
    { subject: user.id, expiresIn: '2h', algorithm: 'HS256' },
  );
}

function publicUser(user) {
  return {
    id: user.id,
    nome: user.nome,
    email: user.email,
    tipo_usuario: user.tipo_usuario,
  };
}

router.post('/cadastro', asyncHandler(async (req, res) => {
  const { nome, email, senha, tipo_usuario: role } = req.body;

  if (!isNonEmptyString(nome, 100) || nome.trim().length < 2) {
    return res.status(400).json({ error: 'Informe um nome com pelo menos 2 caracteres.' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Informe um e-mail válido.' });
  }
  if (!isValidPassword(senha)) {
    return res.status(400).json({ error: 'A senha deve ter entre 10 e 72 bytes.' });
  }
  if (!['cliente', 'lojista'].includes(role)) {
    return res.status(400).json({ error: 'Selecione cliente ou lojista.' });
  }

  const emailNormalizado = normalizeEmail(email);
  const passwordHash = await bcrypt.hash(senha, 12);
  let user;

  try {
    user = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO usuarios (nome, email, senha_hash, tipo_usuario)
         VALUES ($1, $2, $3, $4)
         RETURNING id, nome, email, tipo_usuario`,
        [nome.trim(), emailNormalizado, passwordHash, role],
      );

      if (role === 'lojista') {
        const { nome_fantasia: storeName, endereco: address, latitude, longitude } = req.body;
        const radius = req.body.raio_entrega_km === undefined
          ? 10
          : Number(req.body.raio_entrega_km);

        if (!isNonEmptyString(storeName, 120) || storeName.trim().length < 2
          || !isNonEmptyString(address, 240)
          || !isLatitude(latitude) || !isLongitude(longitude)
          || !Number.isFinite(radius) || radius <= 0 || radius > 100) {
          const error = new Error('Complete os dados da loja e informe uma localização válida.');
          error.status = 400;
          throw error;
        }

        await client.query(
          `INSERT INTO lojas
             (usuario_id, nome_fantasia, endereco, coordenadas, raio_entrega_km)
           VALUES ($1, $2, $3, ST_SetSRID(ST_MakePoint($4, $5), 4326), $6)`,
          [rows[0].id, storeName.trim(), address.trim(), Number(longitude), Number(latitude), radius],
        );
      }

      return rows[0];
    });
  } catch (error) {
    if (error.code === '23505' && error.constraint === 'usuarios_email_key') {
      return res.status(409).json({ error: 'Este e-mail já está cadastrado.' });
    }
    throw error;
  }

  return res.status(201).json({ usuario: publicUser(user), token: issueToken(user) });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const { email, senha, tipo_usuario: role } = req.body;

  if (!isValidEmail(email) || typeof senha !== 'string' || senha.length === 0 || senha.length > 72) {
    return res.status(400).json({ error: 'Informe um e-mail e uma senha válidos.' });
  }
  if (role !== undefined && !['cliente', 'lojista'].includes(role)) {
    return res.status(400).json({ error: 'Selecione cliente ou lojista.' });
  }

  const { rows } = await pool.query(
    `SELECT id, nome, email, senha_hash, tipo_usuario
     FROM usuarios
     WHERE email = $1`,
    [normalizeEmail(email)],
  );
  const user = rows[0];
  const passwordMatches = user ? await bcrypt.compare(senha, user.senha_hash) : false;

  if (!passwordMatches || (role && role !== user.tipo_usuario)) {
    return res.status(401).json({ error: 'E-mail, senha ou perfil incorretos.' });
  }

  return res.json({ usuario: publicUser(user), token: issueToken(user) });
}));

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, nome, email, tipo_usuario
     FROM usuarios
     WHERE id = $1`,
    [req.user.sub],
  );

  if (!rows[0]) return res.status(401).json({ error: 'Sua conta não está mais disponível.' });
  return res.json({ usuario: publicUser(rows[0]) });
}));

module.exports = { router, issueToken };
