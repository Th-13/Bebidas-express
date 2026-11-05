import { buildApp } from './config/app.js';
import { env } from './config/env.js';

const app = await buildApp();

app.listen({ host: env.HOST, port: env.PORT }).then(() => {
  app.log.info(`Servidor Bebidas Express em http://${env.HOST}:${env.PORT}`);
}).catch((error) => {
  app.log.error(error, 'Falha ao iniciar o servidor');
  process.exit(1);
});
