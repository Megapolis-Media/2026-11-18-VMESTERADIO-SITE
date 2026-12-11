import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {createHash, createHmac, randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {mkdtemp, rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {promisify} from 'node:util';
import {createApplication} from '../server/index.mjs';

const origin = 'https://radio.example.test';
const key = 'fixture-support-key-local-only-123';
const guest = {id: 1, kind: 'guest', name: 'Тестовый гость', email: 'guest@example.invalid'};
const guestToken = 'fixture-support-guest-token-123';
const recoveredToken = 'fixture-support-recovered-token-123';
const ticket = {id: 42, subject: 'Технический вопрос', ticketId: 'DEMO-42', status: 'NEW', internal: 'private'};
const message = {id: 3, authorName: 'Гость', authorType: 'visitor', thread: 'client', body: 'Тестовое сообщение', createdAt: '2026-12-11T00:00:00Z'};
const recovery = {recoveryCode: 'AB23', expiresAt: '2026-12-18T00:00:00Z'};
const exec = promisify(execFile);

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return 'http://127.0.0.1:' + server.address().port;
}

async function fixture(t, enabled = true) {
  const dir = await mkdtemp(join(tmpdir(), 'radio-support-test-'));
  const calls = [];
  const state = {mode: '', registered: false};
  const platform = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://mock');
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : undefined;
    calls.push({path: url.pathname, query: url.search, method: req.method, headers: req.headers, body});
    const reply = (data, status = 200) => {
      res.writeHead(status, {'Content-Type': 'application/json'});
      res.end(JSON.stringify(data));
    };
    if (req.headers.authorization !== 'Bearer ' + key || req.headers['x-support-origin'] !== origin ||
        state.mode === 'key') return reply({code: 'INTEGRATION_UNAUTHORIZED', error: key}, 401);
    if (state.mode === 'session') return reply({code: 'SESSION_INVALID'}, 401);
    if (state.mode === 'redirect') { res.writeHead(302, {Location: '/outside'}); return res.end(); }
    if (url.pathname === '/websites/api/v1/register') return reply({
      domain: {origin, status: state.registered ? 'healthy' : 'unreachable', verifiedAt: state.registered ? recovery.expiresAt : null},
    });
    switch (url.pathname) {
      case '/websites/api/v1/sessions': return reply({visitor: guest, visitorToken: guestToken}, 201);
      case '/websites/api/v1/sessions/recover':
        return body?.recoveryCode === recovery.recoveryCode
          ? reply({visitor: guest, visitorToken: recoveredToken})
          : reply({code: 'RECOVERY_INVALID'}, 401);
      case '/websites/api/v1/sessions/resume': return [guestToken, recoveredToken].includes(body?.token)
        ? reply({visitor: guest, visitorToken: body.token})
        : reply({code: 'SESSION_INVALID'}, 401);
      case '/websites/api/v1/sessions/recovery-code': return reply(recovery);
      case '/websites/api/v1/sessions/revoke': return reply({ok: true});
      case '/websites/api/v1/tickets': return req.method === 'POST'
        ? reply({ticket, messages: [message]}, 201) : reply({tickets: [ticket], hasMore: false, nextCursor: null});
      case '/websites/api/v1/tickets/42/messages': return req.method === 'POST'
        ? reply({message}, 201) : reply({ticket, messages: [message, {...message, thread: 'internal'}], hasMore: false, nextCursor: 3});
      case '/websites/api/v1/tickets/42/rating': return reply({ok: true});
      default: return reply({error: 'Unexpected mock route'}, 404);
    }
  });
  const address = await listen(platform);
  const supportEnv = enabled ? {SUPPORT_API_KEY: key, SUPPORT_API_URL: address + '/websites', SUPPORT_SITE_ORIGIN: origin} : {};
  const site = await createApplication({origin, admin: 'owner@example.invalid', database: join(dir, 'site.sqlite'), supportEnv});
  const siteUrl = await listen(site.server);
  t.after(async () => {
    await Promise.all([site.server, platform].map(server => new Promise(resolve => server.close(resolve))));
    site.db.close();
    await rm(dir, {recursive: true, force: true, maxRetries: 3});
  });
  const call = (path, body, headers) => fetch(siteUrl + path, {
    redirect: 'manual', method: body === undefined ? 'GET' : 'POST',
    headers: {...(body === undefined ? {} : {origin, 'content-type': 'application/json'}), ...headers},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {call, calls, state, supportEnv};
}

test('site remains available without credentials and serves a single standard widget', async t => {
  const {call, calls} = await fixture(t, false);
  assert.equal((await call('/healthz')).status, 200);
  const home = await call('/');
  assert.equal(home.status, 200);
  const markup = await home.text();
  assert.equal(markup.match(/<megapolis-support\b/g)?.length, 1);
  assert.match(markup, /<div class="footer-support">[\s\S]*?<megapolis-support id="footer-support" hidden><\/megapolis-support>\s*<a class="megapolis-credit"/);
  assert.equal(markup.match(/\bid="open-support"/g)?.length, 1);
  assert.doesNotMatch(markup, /id="support-form"/);
  const entry = await call('/support-entry.mjs');
  assert.equal(entry.status, 200);
  assert.match(await entry.text(), /customElements\.whenDefined\('megapolis-support'\)/);
  assert.match(markup, /https:\/\/help\.megapolis\.media\/websites\/widget\/v1\.js/);
  assert.equal((await call('/.well-known/support-bridge.json?challenge=demo-1234')).status, 503);
  assert.equal((await call('/support-api/session')).status, 503);
  assert.deepEqual(calls, []);
});

test('bridge signs the challenge and rejects cross-origin requests and oversized bodies', async t => {
  const {call, calls} = await fixture(t);
  const challenge = 'demo-challenge_123';
  const proof = await (await call('/.well-known/support-bridge.json?challenge=' + challenge)).json();
  const keyHash = createHash('sha256').update(key).digest('hex');
  assert.equal(proof.proof, createHmac('sha256', keyHash).update(challenge + '\n' + origin).digest('hex'));
  assert.equal(proof.origin, origin);
  assert.ok(proof.capabilities.includes('guest-recovery'));
  assert.equal((await call('/.well-known/support-bridge.json?challenge=bad')).status, 400);
  assert.equal((await call('/support-api/session', {}, {origin: 'https://other.invalid'})).status, 403);
  assert.equal((await call('/support-api/session', undefined, {'sec-fetch-site': 'same-site'})).status, 403);
  assert.equal((await call('/support-api/session', {}, {'content-type': 'text/plain'})).status, 415);
  assert.equal((await call('/support-api/session', {name: 'x'.repeat(100000)})).status, 413);
  assert.deepEqual(calls, []);
});

test('guest cookie, tickets, pagination, rating and recovery follow the widget contract', async t => {
  const {call, calls} = await fixture(t);
  const start = await call('/support-api/session', {name: guest.name, email: guest.email, visitorToken: 'injected', kind: 'account'});
  const cookie = start.headers.get('set-cookie');
  assert.match(cookie, /^__Host-support-session=[A-Za-z0-9_-]+; Max-Age=31536000; Path=\/; HttpOnly; SameSite=Lax; Secure$/);
  assert.deepEqual(await start.json(), {visitor: {id: 1, name: guest.name, kind: 'guest'}});
  assert.deepEqual(calls.at(-1).body, {kind: 'guest', name: guest.name, email: guest.email});
  const headers = {cookie: cookie.split(';')[0]};
  const created = await call('/support-api/tickets', {subject: ticket.subject, body: message.body, clientRequestId: randomUUID(), status: 'CLOSED'}, headers);
  assert.equal(created.status, 201);
  assert.equal((await created.json()).ticket.internal, undefined);
  assert.equal(calls.at(-1).body.status, undefined);
  await call('/support-api/tickets?before=51&limit=2', undefined, headers);
  assert.equal(calls.at(-1).query, '?limit=2&before=51');
  const page = await (await call('/support-api/tickets/42/messages?after=2', undefined, headers)).json();
  assert.deepEqual(page.messages, [message]);
  assert.equal(calls.at(-1).query, '?after=2&limit=20');
  assert.equal((await call('/support-api/tickets/42/messages', {body: 'Ответ', clientMessageId: randomUUID()}, headers)).status, 201);
  assert.equal((await call('/support-api/tickets/42/rating', {rating: 5}, headers)).status, 200);
  assert.deepEqual(await (await call('/support-api/session/recovery-code', {}, headers)).json(), recovery);
  const restored = await call('/support-api/session/recover', {recoveryCode: 'ab23'});
  assert.equal(restored.status, 200);
  assert.match(restored.headers.get('set-cookie'), new RegExp(recoveredToken));
  assert.equal((await call('/support-api/tickets', undefined, {cookie: restored.headers.get('set-cookie').split(';')[0]})).status, 200);
  assert.match((await call('/support-api/session/forget', {}, headers)).headers.get('set-cookie'), /Max-Age=0/);
});

test('network and invalid integration credentials preserve a valid guest cookie', async t => {
  const {call, calls, state} = await fixture(t);
  const start = await call('/support-api/session', {name: guest.name, email: guest.email});
  const headers = {cookie: start.headers.get('set-cookie').split(';')[0]};
  const invalidCode = await call('/support-api/session/recover', {recoveryCode: 'AB24'}, headers);
  assert.equal((await invalidCode.json()).code, 'RECOVERY_INVALID');
  assert.equal(invalidCode.headers.get('set-cookie'), null);
  state.mode = 'key';
  const keyFailure = await call('/support-api/session', undefined, headers);
  assert.equal(keyFailure.status, 502);
  assert.equal(keyFailure.headers.get('set-cookie'), null);
  const error = await keyFailure.json();
  assert.equal(error.code, 'INTEGRATION_UNAUTHORIZED');
  assert.ok(!error.error.includes(key));
  state.mode = 'redirect';
  assert.equal((await call('/support-api/session', undefined, headers)).status, 502);
  assert.ok(calls.every(request => request.path !== '/outside'));
  state.mode = 'session';
  const sessionFailure = await call('/support-api/session', undefined, headers);
  assert.equal(sessionFailure.status, 401);
  assert.match(sessionFailure.headers.get('set-cookie'), /Max-Age=0/);
});

test('registration command requires healthy and verifiedAt and can run twice', async t => {
  const {state, supportEnv} = await fixture(t);
  const register = () => exec(process.execPath, ['scripts/register-support.mjs'], {env: {...process.env, ...supportEnv}});
  await assert.rejects(register(), {code: 1});
  state.registered = true;
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await register();
    assert.match(result.stdout, /healthy.*verifiedAt=/);
    assert.ok(!result.stdout.includes(key));
  }
});
