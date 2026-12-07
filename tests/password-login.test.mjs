import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {hashPassword} from '../server/auth.mjs';
import {createApplication} from '../server/index.mjs';
import {roleAccounts} from '../server/password-login.mjs';

const origin = 'https://radio.example.test';
const owner = 'owner@example.invalid';
const roles = roleAccounts(owner);
const codes = {owner: 'Ab3!Vx', moderator: 'Q9x&+E', operator: 'Ha7z#9'};
const basic = (email, password) => 'Basic ' + Buffer.from(email + ':' + password).toString('base64');
const cookieOf = response => response.headers.get('set-cookie').split(';')[0];

async function fixture(t, options = {}) {
  const directory = await mkdtemp(join(tmpdir(), 'radio-password-login-'));
  const accounts = join(directory, 'accounts.json');
  const passwords = options.codes ?? codes;
  const entries = await Promise.all(Object.entries(passwords).map(async ([role, code]) => [roles[role], await hashPassword(code)]));
  await writeFile(accounts, JSON.stringify(Object.fromEntries(entries)));
  const app = await createApplication({
    origin, admin: owner, accounts, database: join(directory, 'test.sqlite'), passwordOnly: options.passwordOnly ?? true,
  });
  app.server.listen(0, '127.0.0.1');
  await once(app.server, 'listening');
  t.after(async () => {
    await new Promise(resolve => app.server.close(resolve));
    app.db.close();
    await rm(directory, {recursive: true});
  });
  const request = (path, options) => fetch('http://127.0.0.1:' + app.server.address().port + path, {
    redirect: 'manual', ...options,
  });
  const submit = (password, options = {}) => request('/admin/login' + (options.query ?? ''), {
    method: 'POST',
    headers: {origin: options.origin ?? origin, ...options.headers},
    body: new URLSearchParams({password}),
  });
  return {request, submit};
}

test('owner signs in with only the password and receives a protected session', async t => {
  const {request, submit} = await fixture(t);
  const admin = await request('/admin/tracks/');
  assert.equal(admin.status, 303);
  const page = await request(admin.headers.get('location'));
  const html = await page.text();
  assert.match(html, /name="password"/);
  assert.doesNotMatch(html, /name="email"/);
  assert.equal((await submit('xxxxxx')).status, 401);
  assert.equal((await submit(codes.owner, {origin: 'https://other.example.test'})).status, 403);
  const login = await submit(codes.owner, {query: '?return_to=%2Fadmin%2Ftracks%2F'});
  assert.equal(login.status, 303);
  assert.equal(login.headers.get('location'), '/admin/tracks/');
  const session = login.headers.get('set-cookie');
  assert.match(session, /^__Host-vmeste-admin=/);
  assert.match(session, /HttpOnly; SameSite=Strict; Secure/);
  const cookie = cookieOf(login);
  const config = await request('/api/admin/config', {headers: {cookie}});
  assert.equal(config.status, 200);
  assert.equal((await config.json()).passwordOnly, true);
  assert.equal((await request('/api/admin/config', {headers: {authorization: basic(owner, codes.owner)}})).status, 401);
  const oldLink = await request('/admin/login?staff=1');
  assert.equal(oldLink.status, 200);
  assert.equal(oldLink.headers.get('www-authenticate'), null);
  const logout = await request('/admin/logout', {method: 'POST', headers: {cookie, origin}});
  assert.equal(logout.status, 303);
  assert.equal((await request('/api/admin/config', {headers: {cookie}})).status, 401);
});

test('moderator and music operator each land in their own cabinet and cannot use the other roles', async t => {
  const {request, submit} = await fixture(t);
  const mod = await submit(codes.moderator, {query: '?return_to=%2Fadmin%2Ftracks%2F'});
  assert.equal(mod.headers.get('location'), '/admin/chat/');
  const modCookie = cookieOf(mod);
  assert.equal((await request('/api/admin/chat', {headers: {cookie: modCookie}})).status, 200);
  assert.equal((await request('/api/admin/tracks', {headers: {cookie: modCookie}})).status, 403);
  assert.equal((await request('/api/admin/config', {headers: {cookie: modCookie}})).status, 403);
  const operator = await submit(codes.operator, {headers: {cookie: modCookie}});
  assert.equal(operator.headers.get('location'), '/admin/tracks/');
  const operatorCookie = cookieOf(operator);
  assert.equal((await request('/api/admin/chat', {headers: {cookie: modCookie}})).status, 401);
  assert.equal((await request('/api/admin/tracks', {headers: {cookie: operatorCookie}})).status, 200);
  assert.equal((await request('/api/admin/chat', {headers: {cookie: operatorCookie}})).status, 403);
  assert.equal((await request('/api/admin/config', {headers: {
    cookie: operatorCookie, 'oai-authenticated-user-email': owner, 'x-admin-role': 'owner',
  }})).status, 403);
  assert.equal((await request('/admin/chat/', {headers: {cookie: operatorCookie}})).headers.get('location'), '/admin/tracks/');
});

test('password attempts are limited and a shared password cannot select a role', async t => {
  const {submit} = await fixture(t, {codes: {...codes, moderator: codes.owner}});
  assert.equal((await submit(codes.owner)).status, 401);
  for (let attempt = 1; attempt < 10; attempt++) {
    assert.equal((await submit('wrong1')).status, 401);
  }
  const limited = await submit(codes.operator);
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
});

test('installations without password-only mode can still use their original login', async t => {
  const {request} = await fixture(t, {passwordOnly:false, codes:{owner:'owner-test-password'}});
  const denied = await request('/api/admin/config');
  assert.equal(denied.status, 401);
  assert.match(denied.headers.get('www-authenticate'), /^Basic /);
  const authorized = await request('/api/admin/config', {headers:{authorization:basic(owner,'owner-test-password')}});
  assert.equal(authorized.status, 200);
});
