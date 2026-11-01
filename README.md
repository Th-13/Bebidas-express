# Bebida Express

Aplicativo de delivery com frontend em HTML, CSS e JavaScript vanilla, API Node.js/Express e banco PostgreSQL com PostGIS. A interface também inclui uma demonstração local, identificada como tal e sem pedidos persistidos.

## Requisitos

- Node.js 20 ou superior
- PostgreSQL 14 ou superior com PostGIS habilitado

## Configuração

1. Crie um banco PostgreSQL e habilite o PostGIS:

   ```sql
   CREATE DATABASE bebida_express;
   \c bebida_express
   CREATE EXTENSION IF NOT EXISTS postgis;
   ```

2. Crie as tabelas e índices:

   ```powershell
   psql -d bebida_express -f .\backend\schema.sql
   ```

3. Configure as variáveis de ambiente:

   ```powershell
   Copy-Item .\backend\.env.example .\backend\.env
   ```

   Edite `backend\.env` e informe `DATABASE_URL` e um `JWT_SECRET` aleatório com pelo menos 32 caracteres. Para gerar um segredo local:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

4. Instale e inicie a API e o frontend:

   ```powershell
   cd .\backend
   npm install
   npm start
   ```

   Abra `http://localhost:3000`. O servidor verifica a conexão com PostgreSQL ao iniciar; sem banco configurado, ele encerra com uma mensagem explícita. O modo demonstrativo pode ser aberto sem API ao servir `frontend\` como arquivos estáticos.

## Variáveis de ambiente

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `DATABASE_URL` | Sim | URL de conexão PostgreSQL; mantenha fora do controle de versão. |
| `JWT_SECRET` | Sim | Segredo aleatório de assinatura, mínimo 32 caracteres. |
| `PORT` | Não | Porta HTTP; padrão `3000`. |
| `DATABASE_SSL` | Não | Use `true` quando o provedor exigir TLS. |
| `CORS_ORIGINS` | Não | Origens exatas separadas por vírgula para clientes externos, inclusive um app Capacitor. Vazio significa mesma origem. |

O arquivo `.env` é ignorado pelo Git. Nunca use credenciais reais em `.env.example`.

## Funcionalidades

- Cadastro e login para cliente e lojista, com senha armazenada usando bcrypt e token JWT com validade de duas horas.
- Cadastro do endereço e localização da loja pelo lojista; busca por lojas dentro do raio de entrega via PostGIS.
- Cadastro/edição de produtos e estoque pelo lojista.
- Carrinho por loja, pedidos com reserva transacional de estoque e código de retirada de quatro dígitos.
- Painel do lojista para avançar o status do pedido; a confirmação de entrega exige o código informado ao cliente.
- Modo demonstração local, sem integração com a API e sem persistência de pedidos reais.

## API

- `POST /api/auth/cadastro` e `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/cliente/procurar-adegas?lat=...&lon=...`
- `POST /api/cliente/pedido` e `GET /api/cliente/pedidos`
- `GET /api/lojista/produtos`, `POST /api/lojista/produtos`, `PATCH /api/lojista/produtos/:id`
- `GET /api/lojista/pedidos`
- `PUT /api/lojista/pedidos/:id/status`

Rotas privadas exigem `Authorization: Bearer <token>`. O cadastro aceita `tipo_usuario` igual a `cliente` ou `lojista`; para lojista, também exige `nome_fantasia`, `endereco`, `latitude` e `longitude`.

## Segurança e limites

O backend valida entrada, usa consultas parametrizadas, limita tentativas de autenticação e criação de pedidos, aplica autorização por papel e executa criação/cancelamento de pedidos em transações. O token fica no `localStorage` do navegador para permitir o uso pela interface vanilla; isso aumenta o impacto de uma eventual falha XSS. Em produção, sirva sempre por HTTPS e considere migrar para cookies `HttpOnly` com proteção CSRF. Configure a allowlist `CORS_ORIGINS` antes de conectar clientes de outras origens.

Pagamentos, envio de mensagens e publicação em lojas de aplicativos não estão incluídos: precisam de provedores e credenciais que não foram fornecidos.
