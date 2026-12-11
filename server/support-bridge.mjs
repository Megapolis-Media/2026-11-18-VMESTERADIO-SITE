import {createHash} from 'node:crypto';
import {isSupportCredential, readSupportJson, supportProof, supportRequest, SupportError} from './support-platform.mjs';

const proofPath = '/.well-known/support-bridge.json';
const apiPrefix = '/support-api';
const maxBody = 96 * 1024;
const unavailable = 'Поддержка пока не подключена. Попробуйте позже.';
const invalidSession = 'Начните чат или восстановите переписку.';
const recoveryPattern = /^[A-HJ-NP-Z2-9]{4}$/;
const finiteId = /^[1-9]\d{0,14}$/;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function requireSupport(condition, status, message) {
  if (!condition) throw new SupportError(status, message);
}

function text(value, maximum, optional = false) {
  if (value === undefined && optional) return '';
  requireSupport(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maximum,
    400, 'Проверьте поля обращения.');
  return value.trim();
}

function fields(record, keys) {
  requireSupport(record && typeof record === 'object' && !Array.isArray(record), 502, 'Поддержка вернула некорректный ответ.');
  return Object.fromEntries(keys.filter(key => Object.hasOwn(record, key) &&
    (record[key] === null || ['string', 'number', 'boolean'].includes(typeof record[key]))).map(key => [key, record[key]]));
}

function ticket(value) {
  const result = fields(value, ['id', 'ticketId', 'subject', 'status', 'createdAt']);
  requireSupport(Number.isSafeInteger(result.id) && result.id > 0 && typeof result.subject === 'string' &&
    typeof result.status === 'string', 502, 'Поддержка вернула некорректное обращение.');
  return result;
}

function messages(values) {
  requireSupport(Array.isArray(values), 502, 'Поддержка вернула некорректную переписку.');
  return values.filter(value => value?.thread === 'client').map(value =>
    fields(value, ['id', 'body', 'authorName', 'authorType', 'thread', 'createdAt']));
}

function send(res, payload, status = 200) {
  res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8'});
  res.end(JSON.stringify(payload));
}

export function createSupportBridge(config) {
  const origin = config?.origin;
  const secure = origin?.startsWith('https:');
  const cookie = secure ? '__Host-support-session' : 'support_session';
  const cookieFlags = 'Path=/; HttpOnly; SameSite=Lax' + (secure ? '; Secure' : '');
  const known = new Set();
  const counts = new Map();
  let minute = 0;

  function limited(key, maximum) {
    const now = Math.floor(Date.now() / 60000);
    if (now !== minute) { counts.clear(); minute = now; }
    const value = (counts.get(key) || 0) + 1;
    requireSupport(value <= maximum, 429, 'Слишком много запросов. Попробуйте позже.');
    counts.set(key, value);
  }

  const digest = value => createHash('sha256').update(value).digest('hex');
  const upstream = (path, body, token) => supportRequest(config, path, {body, token});

  function setSession(res, session) {
    const visitor = fields(session?.visitor, ['id', 'kind', 'name']);
    const token = session.visitorToken;
    requireSupport(visitor.kind === 'guest' && Number.isSafeInteger(visitor.id) && visitor.id > 0 &&
      typeof visitor.name === 'string' && isSupportCredential(token), 502, 'Поддержка вернула некорректную сессию.');
    const hashed = digest(token);
    known.delete(hashed);
    known.add(hashed);
    if (known.size > 10000) known.delete(known.values().next().value);
    res.setHeader('Set-Cookie', `${cookie}=${token}; Max-Age=31536000; ${cookieFlags}`);
    return {visitor};
  }

  const clearSession = res => res.setHeader('Set-Cookie', `${cookie}=; Max-Age=0; ${cookieFlags}`);

  async function resume(value) {
    if (!isSupportCredential(value)) throw new SupportError(401, invalidSession, 'SESSION_INVALID');
    const result = await upstream('/sessions/resume', {token: value});
    requireSupport(result.visitor?.kind === 'guest' && isSupportCredential(result.visitorToken),
      502, 'Поддержка вернула некорректную сессию.');
    return result;
  }

  async function route(req, res, url) {
    const method = req.method;
    if (url.pathname === proofPath) {
      requireSupport(method === 'GET', 405, 'Метод не поддерживается.');
      const challenge = url.searchParams.get('challenge');
      requireSupport(challenge && /^[A-Za-z0-9_-]{8,128}$/.test(challenge), 400, 'Некорректный challenge.');
      return send(res, supportProof(config, challenge));
    }

    requireSupport(method === 'GET' || method === 'POST', 405, 'Метод не поддерживается.');
    const requestOrigin = req.headers.origin;
    requireSupport(!['cross-site', 'same-site'].includes(req.headers['sec-fetch-site']) &&
      (requestOrigin === origin || method === 'GET' && requestOrigin === undefined), 403, 'Origin сайта не совпадает.');
    const path = url.pathname.slice(apiPrefix.length);
    const thread = /^\/tickets\/([1-9]\d{0,14})\/(messages|rating)$/.exec(path);
    const guestAction = ['/session/recover', '/session/recovery-code', '/session/forget', '/session/logout'].includes(path);
    requireSupport(path === '/session' || path === '/tickets' || method === 'POST' && guestAction ||
      thread && (thread[2] === 'messages' || method === 'POST'), 404, 'Маршрут поддержки не найден.');

    const prefix = cookie + '=';
    const token = req.headers.cookie?.split(';').map(part => part.trim())
      .find(part => part.startsWith(prefix))?.slice(prefix.length);
    const hashed = isSupportCredential(token) ? digest(token) : '';
    const peer = req.socket.remoteAddress || 'local';
    limited('global', 1200);
    limited(known.has(hashed) ? 'session:' + hashed : 'peer:' + peer, 120);
    if (method === 'POST' && ['/session', '/session/recover'].includes(path)) limited('guest:' + peer, 30);

    let body;
    if (method === 'POST') {
      requireSupport(/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || ''), 415, 'Требуется JSON.');
      requireSupport(Number(req.headers['content-length'] || 0) <= maxBody, 413, 'Слишком большой запрос.');
      body = await readSupportJson(req.iterator({destroyOnReturn: false}), maxBody, 413, 'Слишком большой или некорректный запрос.', 400);
    }
    if (path === '/session/logout') {
      clearSession(res);
      return send(res, {ok: true});
    }
    if (path === '/session/recover') {
      const recoveryCode = text(body.recoveryCode, 4).toUpperCase();
      requireSupport(recoveryPattern.test(recoveryCode), 400, 'Введите код из четырёх символов.');
      return send(res, setSession(res, await upstream('/sessions/recover', {recoveryCode})));
    }
    if (path === '/session' && method === 'POST') {
      const name = text(body.name, 120);
      const email = text(body.email, 254, true);
      let existing;
      if (hashed) {
        try { existing = await resume(token); }
        catch (error) { if (error.code !== 'SESSION_INVALID') throw error; }
      }
      requireSupport(!email && existing || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 400, 'Укажите корректный email.');
      return send(res, setSession(res, await upstream('/sessions',
        {kind: 'guest', name, ...(email ? {email} : {})}, existing?.visitorToken)));
    }

    const session = await resume(token);
    const credential = session.visitorToken;
    if (path === '/session') return send(res, setSession(res, session));
    if (path === '/session/recovery-code') {
      const result = fields(await upstream('/sessions/recovery-code', {}, credential), ['recoveryCode', 'expiresAt']);
      requireSupport(recoveryPattern.test(result.recoveryCode) && Number.isFinite(Date.parse(result.expiresAt)),
        502, 'Поддержка вернула некорректный код.');
      return send(res, result);
    }
    if (path === '/session/forget') {
      await upstream('/sessions/revoke', {}, credential);
      clearSession(res);
      return send(res, {ok: true});
    }
    if (path === '/tickets' && method === 'GET') {
      const before = url.searchParams.get('before'), limit = url.searchParams.get('limit') ?? '30';
      requireSupport((before === null || finiteId.test(before)) && /^(?:[1-9]\d?|100)$/.test(limit), 400, 'Некорректная страница обращений.');
      const params = new URLSearchParams({limit, ...(before ? {before} : {})});
      const result = await upstream('/tickets?' + params, undefined, credential);
      requireSupport(Array.isArray(result.tickets), 502, 'Поддержка вернула некорректный список обращений.');
      return send(res, {...fields(result, ['hasMore', 'nextCursor']), tickets: result.tickets.map(ticket)});
    }
    if (path === '/tickets') {
      requireSupport(typeof body.clientRequestId === 'string' && uuid.test(body.clientRequestId), 400, 'Некорректный идентификатор запроса.');
      const result = await upstream('/tickets', {
        subject: text(body.subject, 240), body: text(body.body, 12000), clientRequestId: body.clientRequestId,
      }, credential);
      return send(res, {ticket: ticket(result.ticket), messages: messages(result.messages)}, 201);
    }
    if (thread[2] === 'rating') {
      requireSupport(Number.isInteger(body.rating) && body.rating >= 1 && body.rating <= 5, 400, 'Некорректная оценка.');
      await upstream(path, {rating: body.rating, comment: text(body.comment || undefined, 4000, true)}, credential);
      return send(res, {ok: true});
    }
    if (method === 'POST') {
      requireSupport(typeof body.clientMessageId === 'string' && uuid.test(body.clientMessageId), 400, 'Некорректный идентификатор сообщения.');
      const result = await upstream(path, {body: text(body.body, 12000), clientMessageId: body.clientMessageId}, credential);
      const [message] = messages([result.message]);
      requireSupport(message, 502, 'Поддержка вернула некорректное сообщение.');
      return send(res, {message}, 201);
    }
    const after = url.searchParams.get('after') ?? '0';
    requireSupport(/^\d{1,15}$/.test(after), 400, 'Некорректный курсор.');
    const result = await upstream(path + '?after=' + after + '&limit=20', undefined, credential);
    return send(res, {...fields(result, ['hasMore', 'nextCursor']), ticket: ticket(result.ticket), messages: messages(result.messages)});
  }

  return async (req, res, url) => {
    if (url.pathname !== proofPath && !url.pathname.startsWith(apiPrefix + '/') && url.pathname !== apiPrefix) return false;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (!config) { req.resume(); send(res, {error: unavailable}, 503); return true; }
    try { await route(req, res, url); }
    catch (error) {
      req.resume();
      const status = error instanceof SupportError ? error.status : 502;
      if (error.code === 'SESSION_INVALID' && url.pathname !== apiPrefix + '/session/recover') clearSession(res);
      if (status === 429) res.setHeader('Retry-After', '60');
      send(res, {error: error instanceof SupportError ? error.message : 'Не удалось связаться с поддержкой.',
        ...(error instanceof SupportError && error.code ? {code: error.code} : {})}, status);
    }
    return true;
  };
}
