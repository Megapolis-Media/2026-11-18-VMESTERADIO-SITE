export const metrikaId = /^[1-9][0-9]{0,11}$/;
const allowedOrigin = 'https://vmesteradio.ru';
let tag, desired, active;

function loadTag() {
  const ym = window.ym ??= function () { (ym.a ??= []).push(arguments); };
  ym.l ??= Date.now();
  const script = document.createElement('script');
  script.src = 'https://mc.yandex.ru/metrika/tag.js';
  script.async = true;
  const loaded = new Promise((resolve, reject) => {
    script.onload = resolve;
    script.onerror = reject;
  });
  document.head.append(script);
  return loaded;
}

export async function configureMetrika(settings) {
  if (location.origin !== allowedOrigin || window.top !== window ||
      location.pathname.startsWith('/admin') || new URLSearchParams(location.search).has('preview')) return;
  const id = settings.counter;
  const enabled = settings.counterEnabled ?? Boolean(id);
  desired = enabled && typeof id === 'string' && metrikaId.test(id)
    ? {id: Number(id), webvisor: settings.counterWebvisor === true}
    : null;
  if (desired) {
    try { await (tag ??= loadTag()); } catch { return; }
  }
  if (active?.id === desired?.id && active?.webvisor === desired?.webvisor) return;
  if (active) window.ym(active.id, 'destruct');
  active = desired;
  if (active) window.ym(active.id, 'init', {
    clickmap: true,
    trackLinks: true,
    accurateTrackBounce: true,
    webvisor: active.webvisor,
  });
}

export function metrikaGoal(name) {
  if (active) window.ym(active.id, 'reachGoal', name);
}
