import {metrikaId} from '../metrika.mjs';

export const metrikaSnippetLimit = 64 * 1024;
const damaged = 'Не удалось прочитать код Метрики. Загрузите стандартный TXT-сниппет из кабинета Яндекса.';

function readInitOptions(source, offset) {
  const token = /\s+|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|"(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'|[a-zA-Z_$][\w$]*|\d+(?:\.\d+)?|[{}[\](),:.+-]/y;
  token.lastIndex = offset;
  function next() {
    let value;
    do { value = token.exec(source)?.[0]; }
    while (value && (/^\s/.test(value) || value.startsWith('/')));
    if (!value) throw new Error(damaged);
    return value;
  }
  if (next() !== ',') throw new Error(damaged);
  if (next() !== '{') throw new Error(damaged);
  let webvisor;
  let key = next();
  while (key !== '}') {
    if (!/^(?:[\w$]+|["'][\w$]+["'])$/.test(key) || next() !== ':') throw new Error(damaged);
    const value = next();
    if ([',', '}', ')', ']'].includes(value)) throw new Error(damaged);
    const brackets = new Map([['{', '}'], ['[', ']'], ['(', ')']]);
    const open = [];
    let part = value;
    let parts = 0;
    while (open.length || ![',', '}'].includes(part)) {
      if (brackets.has(part)) open.push(brackets.get(part));
      else if (['}', ']', ')'].includes(part) && open.pop() !== part) throw new Error(damaged);
      parts++;
      part = next();
    }
    if (key.replace(/^['"]|['"]$/g, '') === 'webvisor') {
      if (parts !== 1 || !['true', 'false'].includes(value) || (webvisor !== undefined && webvisor !== (value === 'true'))) {
        throw new Error('В сниппете указано некорректное значение Вебвизора.');
      }
      webvisor = value === 'true';
    }
    key = part === ',' ? next() : part;
  }
  if (next() !== ')') throw new Error(damaged);
  return webvisor;
}

export function parseMetrikaSnippet(source) {
  if (source.length > metrikaSnippetLimit) throw new Error('Размер TXT-файла должен быть до 64 КБ.');
  if (!source.trim()) throw new Error('TXT-файл пуст.');
  const ids = new Set();
  let webvisor;
  function addId(id) {
    if (!metrikaId.test(id)) throw new Error('В сниппете указан некорректный номер счётчика.');
    ids.add(id);
  }
  for (const match of source.matchAll(/\bym\s*\(\s*([^,()]*)\s*,\s*(['"])init\2/g)) {
    addId(match[1].trim());
    const flag = readInitOptions(source, match.index + match[0].length);
    if (flag === undefined) continue;
    if (webvisor !== undefined && webvisor !== flag) throw new Error('В сниппете указаны разные значения Вебвизора.');
    webvisor = flag;
  }
  const urls = source.match(/(?:https?:)?\/\/mc\.yandex\.(?:ru|com)\/(?:metrika\/tag\.js|watch\/)[^\s"'<>)]*/gi) ?? [];
  const standalone = source.trim();
  if (/^\/(?:metrika\/tag\.js\?|watch\/)\S+$/.test(standalone)) urls.push(standalone);
  for (const value of urls) {
    const url = new URL(value.replaceAll('&amp;', '&'), 'https://mc.yandex.ru');
    if (url.pathname === '/metrika/tag.js') url.searchParams.getAll('id').forEach(addId);
    if (url.pathname.startsWith('/watch/')) addId(url.pathname.slice('/watch/'.length));
  }
  if (!ids.size) throw new Error(damaged);
  if (ids.size !== 1) throw new Error('В сниппете указаны разные номера счётчиков. Оставьте код одного счётчика.');
  return {id: [...ids][0], webvisor};
}

export function checkMetrika(id, onLoad) {
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.title = 'Диагностика Яндекс.Метрики';
  frame.sandbox = 'allow-scripts';
  frame.referrerPolicy = 'no-referrer';
  frame.src = '/metrika-check.html#' + id;
  return new Promise(resolve => {
    let loaded = false;
    function finish(status) {
      clearTimeout(timer);
      removeEventListener('message', receive);
      frame.remove();
      resolve(status);
    }
    function receive(event) {
      if (event.source !== frame.contentWindow || event.origin !== 'null' ||
          event.data?.type !== 'metrika-check' || event.data.id !== id) return;
      if (event.data.status === 'loaded') {
        loaded = true;
        onLoad();
      } else if (['ready', 'network-error'].includes(event.data.status)) {
        finish(event.data.status);
      }
    }
    const timer = setTimeout(() => finish(loaded ? 'init-timeout' : 'load-timeout'), 8000);
    addEventListener('message', receive);
    document.body.append(frame);
  });
}
