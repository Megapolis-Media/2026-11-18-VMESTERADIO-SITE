import {supportConfiguration, supportRequest} from '../server/support-platform.mjs';

try {
  const config = supportConfiguration();
  if (!config) throw new Error('Проверьте серверные параметры Megapolis Support.');
  const {domain} = await supportRequest(config, '/register', {
    body: {origin: config.origin, name: config.name},
    timeout: 20000,
  });
  if (domain?.origin !== config.origin || domain.status !== 'healthy' ||
      typeof domain.verifiedAt !== 'string' || !Number.isFinite(Date.parse(domain.verifiedAt))) {
    throw new Error('Домен не подтверждён. Проверьте публичный маршрут подписи и настройки интеграции.');
  }
  console.log(`Megapolis Support: ${domain.origin} · healthy · verifiedAt=${domain.verifiedAt}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
