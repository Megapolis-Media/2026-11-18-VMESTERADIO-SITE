import {randomBytes} from 'node:crypto';
import {authenticate} from './auth.mjs';

const loginPath = '/admin/login';
const attemptWindow = 10 * 60 * 1000;
const sessionLifetime = 8 * 60 * 60 * 1000;
export const isOwnerCode = (value) => value.length === 6 && /^[!-~]+$/.test(value);

function redirect(res, location, headers = {}) {
  res.writeHead(303, {Location: location, ...headers});
  res.end();
}

function loginPage(res, target, status = 200, message = '') {
  res.writeHead(status, {'Content-Type': 'text/html; charset=utf-8'});
  res.end(`<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Вход в админку — Вместе радио</title>
<style>
  *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:#f2f5f3;color:#183533;font:16px/1.5 system-ui,sans-serif}
  main{width:min(100%,400px);background:#fff;border:1px solid #d5e0d9;border-radius:16px;padding:clamp(20px,5vw,36px)}
  h1{margin:0 0 20px;font-size:1.55rem;line-height:1.2}label{display:block;font-weight:600;margin-bottom:6px}
  input,button{width:100%;min-height:44px;font:inherit;border:1px solid #72887b;border-radius:8px;padding:9px 12px}
  button{margin-top:16px;background:#195541;color:#fff;border-color:#195541;font-weight:700;cursor:pointer}
  input:focus-visible,button:focus-visible{outline:3px solid #bf5b18;outline-offset:3px}.message{margin:8px 0 0;color:#9e291b}
</style></head><body><main>
<h1>Вход в админку</h1>
<form method="post" action="${loginPath}?return_to=${encodeURIComponent(target)}">
  <label for="password">Пароль</label>
  <input id="password" name="password" type="password" autocomplete="current-password" maxlength="6" required
    ${message ? 'aria-invalid="true" aria-describedby="login-message"' : ''}>
  ${message ? `<p class="message" id="login-message" role="alert">${message}</p>` : ''}
  <button type="submit">Войти</button>
</form></main></body></html>`);
}

export function createOwnerLogin({origin, email, accounts}) {
  const secure = origin.startsWith('https:');
  const cookie = secure ? '__Host-vmeste-owner' : 'vmeste-owner';
  const cookieFlags = `Path=/; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`;
  const sessions = new Map();
  let windowEnds = 0;
  let attempts = 0;

  function token(req) {
    const value = req.headers.cookie?.split(';').map(part => part.trim())
      .find(part => part.startsWith(cookie + '='))?.slice(cookie.length + 1);
    return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : null;
  }

  function signedIn(req) {
    return (sessions.get(token(req)) ?? 0) > Date.now();
  }

  function targetPath(value) {
    if (!value?.startsWith('/admin/')) return '/admin/';
    try {
      const target = new URL(value, origin);
      if (target.origin === origin && target.pathname.startsWith('/admin/') &&
          target.pathname !== loginPath && target.pathname !== '/admin/logout') {
        return target.pathname + target.search;
      }
    } catch {}
    return '/admin/';
  }

  async function route(req, res, url) {
    const login = url.pathname === loginPath && url.searchParams.get('staff') !== '1';
    const logout = url.pathname === '/admin/logout';
    if (!login && !logout) return false;
    res.setHeader('Cache-Control', 'no-store');
    const target = targetPath(url.searchParams.get('return_to'));
    if (login && ['GET', 'HEAD'].includes(req.method)) {
      if (signedIn(req)) redirect(res, target);
      else loginPage(res, target);
      return true;
    }
    if (req.method !== 'POST' || req.headers.origin !== origin) {
      res.writeHead(req.method === 'POST' ? 403 : 405);
      res.end();
      return true;
    }
    if (logout) {
      sessions.delete(token(req));
      redirect(res, loginPath, {'Set-Cookie': `${cookie}=; Max-Age=0; ${cookieFlags}`});
      return true;
    }
    if (req.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded') {
      res.writeHead(415);
      res.end();
      return true;
    }
    let size = 0;
    const chunks = [];
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 512) {
        res.writeHead(413);
        res.end();
        return true;
      }
      chunks.push(chunk);
    }
    const password = new URLSearchParams(Buffer.concat(chunks).toString('utf8')).get('password') ?? '';
    const now = Date.now();
    if (now >= windowEnds) {
      windowEnds = now + attemptWindow;
      attempts = 0;
    }
    if (attempts >= 10) {
      res.setHeader('Retry-After', String(Math.ceil((windowEnds - now) / 1000)));
      loginPage(res, target, 429, 'Слишком много попыток. Попробуйте позже.');
      return true;
    }
    attempts++;
    const credential = 'Basic ' + Buffer.from(`${email}:${password}`).toString('base64');
    if (!isOwnerCode(password) || await authenticate(credential, accounts) !== email) {
      loginPage(res, target, 401, 'Неверный пароль.');
      return true;
    }
    for (const [key, expires] of sessions) if (expires <= now) sessions.delete(key);
    if (sessions.size >= 64) sessions.delete(sessions.keys().next().value);
    const session = randomBytes(32).toString('base64url');
    sessions.set(session, now + sessionLifetime);
    redirect(res, target, {'Set-Cookie': `${cookie}=${session}; ${cookieFlags}`});
    return true;
  }

  return {email, route, signedIn, loginUrl: (target) => `${loginPath}?return_to=${encodeURIComponent(target)}`};
}
