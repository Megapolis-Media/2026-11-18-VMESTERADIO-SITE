import assert from 'node:assert/strict';
import test from 'node:test';
import {defaults, upgrade} from '../server/api.mjs';
import {parseMetrikaSnippet} from '../public/admin/metrika-import.mjs';

const id = '91642130';
const init = (options = '{}', counter = id) => 'ym(' + counter + ', "init", ' + options + ');';
const script = '<script src="https://mc.yandex.ru/metrika/tag.js?id=' + id + '"></script>';
const watch = '<noscript><img src="https://mc.yandex.ru/watch/' + id + '" alt=""></noscript>';

test('import finds a single consistent counter and extracts only explicit Webvisor', () => {
  const snippet = script + '<script>' +
    init('{referrer:document.referrer, ecommerce:"dataLayer", params:{webvisor:false}, "webvisor":true,}') +
    '</script>' + watch;
  assert.deepEqual(parseMetrikaSnippet(snippet), {id, webvisor: true});
  assert.deepEqual(parseMetrikaSnippet(init('{/* webvisor: true */ webvisor:false}')), {id, webvisor: false});
  assert.deepEqual(parseMetrikaSnippet(init('{label:"webvisor:true"}')), {id, webvisor: undefined});
  assert.deepEqual(parseMetrikaSnippet(script), {id, webvisor: undefined});
  assert.deepEqual(parseMetrikaSnippet('/watch/' + id), {id, webvisor: undefined});
});

test('import rejects empty, damaged, invalid and ambiguous snippets', () => {
  assert.throws(() => parseMetrikaSnippet(' \n'), /пуст/);
  assert.throws(() => parseMetrikaSnippet('<script>var counter = ' + id + '</script>'), /прочитать/);
  assert.throws(() => parseMetrikaSnippet('ym(' + id + ', "init", {webvisor:true'), /прочитать/);
  assert.throws(() => parseMetrikaSnippet(init('{webvisor:true') + watch), /прочитать/);
  assert.throws(() => parseMetrikaSnippet(init('{webvisor:fun()}')), /Вебвизора/);
  assert.throws(() => parseMetrikaSnippet(init('{}', '1e8') + watch), /некорректный номер/);
  assert.throws(() => parseMetrikaSnippet(init('{}', '12345678') + watch), /разные номера/);
  assert.throws(() => parseMetrikaSnippet('https://mc.yandex.ru/metrika/tag.js?id=12&id=34'), /разные номера/);
  assert.throws(() => parseMetrikaSnippet('x'.repeat(65537)), /64 КБ/);
});

test('legacy settings keep an active counter and leave Webvisor off', () => {
  const settings = {...defaults, counter: id};
  delete settings.counterEnabled;
  delete settings.counterWebvisor;
  const upgraded = upgrade(settings);
  assert.equal(upgraded.counter, id);
  assert.equal(upgraded.counterEnabled, true);
  assert.equal(upgraded.counterWebvisor, false);
  assert.equal(upgrade({...upgraded, counterEnabled: false}).counterEnabled, false);
});
