import {createHash, createHmac} from 'node:crypto';

const secret = /^[A-Za-z0-9_-]{20,512}$/;
const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
export const isSupportCredential = (value) => typeof value === 'string' && secret.test(value);

export class SupportError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function supportConfiguration(env = process.env) {
  const key = env.SUPPORT_API_KEY?.trim();
  if (!isSupportCredential(key)) return null;
  try {
    const site = new URL(env.SUPPORT_SITE_ORIGIN || env.PUBLIC_ORIGIN || 'https://vmesteradio.ru');
    const base = new URL(env.SUPPORT_API_URL || 'https://help.megapolis.media/websites');
    for (const url of [site, base]) {
      if (url.username || url.password || url.search || url.hash ||
          !(url.protocol === 'https:' || url.protocol === 'http:' && loopback.has(url.hostname))) return null;
    }
    if (site.pathname !== '/' || /\/api\/v1\/?$/.test(base.pathname)) return null;
    return {key, origin: site.origin, base: base.href.replace(/\/+$/, ''), name: env.SUPPORT_SITE_NAME?.trim() || 'Вместе Радио'};
  } catch {
    return null;
  }
}

export function supportProof({key, origin}, challenge) {
  const digest = createHash('sha256').update(key).digest('hex');
  return {
    protocol: 'support-websites', version: '1.0', origin, challenge,
    capabilities: ['identity', 'tickets', 'messages', 'polling', 'guest-recovery'],
    proof: createHmac('sha256', digest).update(challenge + '\n' + origin).digest('hex'),
  };
}

export async function readSupportJson(stream, maximum, status, message, invalidStatus = status) {
  let length = 0;
  const chunks = [];
  if (stream) {
    for await (const chunk of stream) {
      length += chunk.byteLength;
      if (length > maximum) throw new SupportError(status, message);
      chunks.push(chunk);
    }
  }
  try {
    const result = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!result || typeof result !== 'object' || Array.isArray(result)) throw Error();
    return result;
  } catch {
    throw new SupportError(invalidStatus, message);
  }
}

export async function supportRequest(config, path, {body, token, timeout = 10000} = {}) {
  const badResponse = 'Поддержка вернула некорректный ответ.';
  let response, result;
  try {
    response = await fetch(config.base + '/api/v1' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        Authorization: 'Bearer ' + config.key,
        'X-Support-Origin': config.origin,
        Accept: 'application/json',
        ...(body !== undefined ? {'Content-Type': 'application/json'} : {}),
        ...(token ? {'X-Support-Session': token} : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
      redirect: 'error',
    });
    result = await readSupportJson(response.body, 1024 * 1024, 502, badResponse);
  } catch (error) {
    if (error instanceof SupportError) throw error;
    throw new SupportError(502, 'Поддержка временно недоступна. Попробуйте позже.');
  }
  if (response.ok) return result;
  switch (result.code) {
    case 'INTEGRATION_UNAUTHORIZED':
      throw new SupportError(502, 'Подключение поддержки требует проверки.', result.code);
    case 'SESSION_INVALID':
      throw new SupportError(401, 'Начните чат или восстановите переписку.', result.code);
    case 'RECOVERY_INVALID':
      throw new SupportError(401, 'Проверьте код восстановления.', result.code);
    case 'RECOVERY_RATE_LIMITED':
      throw new SupportError(429, 'Слишком много попыток восстановления. Попробуйте позже.', result.code);
  }
  const status = response.status >= 500 || response.status === 401 ? 502 : response.status;
  const message = {
    403: 'Действие недоступно.',
    404: 'Обращение не найдено.',
    409: 'Обращение изменилось или уже закрыто. Обновите переписку.',
    429: 'Слишком много запросов. Попробуйте позже.',
    502: 'Поддержка временно недоступна. Попробуйте позже.',
  }[status] || 'Не удалось выполнить запрос поддержки. Проверьте данные.';
  throw new SupportError(status, message);
}
