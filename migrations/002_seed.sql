INSERT INTO regioes (id, nome, uf, cidade, ativa)
VALUES ('11111111-1111-4111-8111-111111111111', 'Cubatão', 'SP', 'Cubatão', TRUE)
ON CONFLICT DO NOTHING;

INSERT INTO feature_flags (chave, valor, descricao)
VALUES
  ('pedidos_ativos', TRUE, 'Permite criação de pedidos em produção.'),
  ('checkout_gateway', TRUE, 'Ativa checkout do gateway.')
ON CONFLICT (chave) DO NOTHING;

INSERT INTO categorias (slug, nome, ordem)
VALUES
  ('cervejas', 'Cervejas', 1),
  ('vinhos', 'Vinhos', 2),
  ('destilados', 'Destilados', 3),
  ('sem_alcool', 'Sem álcool', 4),
  ('outros', 'Outros', 5)
ON CONFLICT (slug) DO NOTHING;
