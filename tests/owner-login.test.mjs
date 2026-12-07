import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {hashPassword} from '../server/auth.mjs';
import {createApplication} from '../server/index.mjs';

const origin = 'https://radio.example.test';
const owner = 'owner@example.invalid';
const staff = 'staff@example.test';
const ownerCode = 'Ab3!Vx';
const staffPassword = 'staff-test-password';
const basic = (email, password) => 'Basic ' + Buffer.from(email + ':' + password).toString('base64');

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'radio-owner-login-'));
  const accounts = join(directory, 'accounts.json');
  await writeFile(accounts, JSON.stringify({
    [owner]: await hashPassword(ownerCode),
    [staff]: await hashPassword(staffPassword),
  }));
  const app = await createApplication({
    origin, admin: owner, accounts, database: join(directory, 'test.sqlite'), ownerPasswordOnly: true,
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
    headers: {origin: options.origin ?? origin},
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
  assert.equal((await submit(ownerCode, {origin: 'https://other.example.test'})).status, 403);
  const login = await submit(ownerCode, {query: '?return_to=%2Fadmin%2Ftracks%2F'});
  assert.equal(login.status, 303);
  assert.equal(login.headers.get('location'), '/admin/tracks/');
  const session = login.headers.get('set-cookie');
  assert.match(session, /^__Host-vmeste-owner=/);
  assert.match(session, /HttpOnly; SameSite=Strict; Secure/);
  const cookie = session.split(';')[0];
  assert.equal((await request('/api/admin/config', {headers: {cookie}})).status, 200);
  assert.equal((await request('/api/admin/config', {headers: {authorization: basic(owner, ownerCode)}})).status, 401);
  assert.equal((await request('/admin/login?staff=1', {headers: {authorization: basic(staff, staffPassword)}})).status, 303);
  const logout = await request('/admin/logout', {method: 'POST', headers: {cookie, origin}});
  assert.equal(logout.status, 303);
  assert.equal((await request('/api/admin/config', {headers: {cookie}})).status, 401);
});

test('owner password attempts are limited even without a session cookie', async t => {
  const {submit} = await fixture(t);
  for (let attempt = 0; attempt < 10; attempt++) {
    assert.equal((await submit('wrong1')).status, 401);
  }
  const limited = await submit(ownerCode);
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
});
