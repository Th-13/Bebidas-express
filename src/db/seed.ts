import { randomUUID } from 'node:crypto';
import { db } from '../config/db.js';
import { featureFlags, regioes, categorias, usuarios, lojas } from './schema.js';

async function seed() {
  const regionId = randomUUID();
  const adminId = randomUUID();
  const lojaId = randomUUID();

  await db.insert(regioes).values({
    id: regionId,
    nome: 'Cubatão',
    uf: 'SP',
    cidade: 'Cubatão',
    ativa: true,
  }).onConflictDoNothing();

  await db.insert(featureFlags).values([
    { chave: 'pedidos_ativos', valor: true, descricao: 'Permite criação de pedidos em produção.' },
    { chave: 'checkout_gateway', valor: true, descricao: 'Ativa checkout do gateway.' },
  ]).onConflictDoNothing();

  await db.insert(categorias).values([
    { slug: 'cervejas', nome: 'Cervejas', ordem: 1 },
    { slug: 'vinhos', nome: 'Vinhos', ordem: 2 },
    { slug: 'destilados', nome: 'Destilados', ordem: 3 },
    { slug: 'sem_alcool', nome: 'Sem álcool', ordem: 4 },
    { slug: 'outros', nome: 'Outros', ordem: 5 },
  ]).onConflictDoNothing();

  await db.insert(usuarios).values({
    id: adminId,
    perfil: 'ADMIN',
    nome: 'Admin Bebidas Express',
    email: 'admin@bebidas-express.local',
    senhaHash: '$argon2id$v=19$m=65536,t=3,p=4$dev-placeholder',
    emailVerificado: true,
    status: 'ATIVO',
  }).onConflictDoNothing();

  await db.insert(lojas).values({
    id: lojaId,
    usuarioId: adminId,
    regioesId: regionId,
    tipo: 'ADEGA',
    nomeFantasia: 'Adega de Teste',
    cnpj: '12345678000199',
    taxaEntrega: '6.50',
    comissaoPercentual: '10.00',
    raioEntregaKm: 10,
    verificada: true,
    ativa: true,
    onboardingPagamento: true,
    regiaoAtiva: true,
  }).onConflictDoNothing();

  console.log('Seed concluída com região, categorias e loja de exemplo.');
}

seed().catch((error) => {
  console.error('Seed failed', error);
  process.exit(1);
});
