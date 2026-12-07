// Bind editable copy to text nodes and attributes. Never replace a block's markup or listeners.
const tracked = new WeakMap();
const hrefDefaults = new WeakMap();
const observedAttributes = ['aria-label', 'alt', 'placeholder', 'content'];
const hiddenAttribute = 'data-editor-empty';
const textParents = 'p,h1,h2,h3,small,li,span.eyebrow,div.scroll-cue';
let observer, catalogPromise, revision = 0, previousSignature = null;
let exact = new Map(), templates = new Map();

function fieldStates(node) {
  if (!tracked.has(node)) tracked.set(node, new Map());
  return tracked.get(node);
}

function escapePattern(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function compileTemplate(value) {
  const names = [], pieces = [];
  let end = 0;
  for (const token of value.matchAll(/\{([А-Яа-яЁёA-Za-z_]+)\}/g)) {
    pieces.push(escapePattern(value.slice(end, token.index)), token[1] === 'действие' ? '(.+)' : '(\\d+)');
    names.push(token[1]);
    end = token.index + token[0].length;
  }
  if (!names.length) return null;
  pieces.push(escapePattern(value.slice(end)));
  return { pattern: new RegExp('^' + pieces.join('') + '$'), names };
}

function indexFields(catalog, edits) {
  exact = new Map(); templates = new Map();
  const fields = [];
  for (const field of catalog) {
    const replacement = Object.hasOwn(edits, field.key) && edits[field.key];
    if (typeof replacement !== 'string' || replacement === field.value) continue;
    const attribute = field.attribute || 'text';
    const format = compileTemplate(field.value);
    const item = { ...field, replacement, format };
    if (format) {
      if (!templates.has(attribute)) templates.set(attribute, []);
      templates.get(attribute).push(item);
    } else {
      const key = attribute + '\0' + field.value;
      if (!exact.has(key)) exact.set(key, []);
      exact.get(key).push(item);
    }
    fields.push(item);
  }
  return fields;
}

function replacementFor(parent, attribute, raw) {
  const original = raw.trim();
  for (const field of exact.get(attribute + '\0' + original) || []) {
    if (parent.matches(field.selector)) return field.replacement;
  }
  for (const field of templates.get(attribute) || []) {
    const captures = field.format.pattern.exec(original);
    if (!captures || !parent.matches(field.selector)) continue;
    return field.replacement.replace(/\{([А-Яа-яЁёA-Za-z_]+)\}/g, (token, name) => {
      const index = field.format.names.indexOf(name);
      return index < 0 ? token : captures[index + 1];
    });
  }
  return undefined;
}

function update(node, attribute, current, parent) {
  const last = tracked.get(node)?.get(attribute);
  const raw = last && last.rendered === current ? last.raw : current;
  const value = replacementFor(parent, attribute, raw);
  const rendered = value === undefined ? raw : value.trim() ? raw.replace(/^(\s*)[\s\S]*?(\s*)$/, (_, before, after) => before + value + after) : '';
  if (value === undefined) tracked.get(node)?.delete(attribute);
  else fieldStates(node).set(attribute, { raw, rendered });
  if (rendered !== current) {
    if (attribute === 'text') node.data = rendered;
    else node.setAttribute(attribute, rendered);
  }
  // When a phone number is edited, the corresponding call target follows it.
  if (attribute === 'text' && /\d[\s()\-]*\d/.test(raw)) {
    const link = parent.closest('a[href^="tel:"],a[href^="https://t.me/+"]');
    if (link) {
      if (value === undefined && hrefDefaults.has(link)) {
        link.setAttribute('href', hrefDefaults.get(link)); hrefDefaults.delete(link);
      } else if (value !== undefined) {
        const number = rendered.replace(/[^0-9]/g, '');
        if (number.length >= 7 && number.length <= 15) {
          if (!hrefDefaults.has(link)) hrefDefaults.set(link, link.getAttribute('href'));
          const base = hrefDefaults.get(link).startsWith('tel:') ? 'tel:' + (rendered.includes('+') ? '+' : '') : 'https://t.me/+';
          link.setAttribute('href', base + number);
        } else if (hrefDefaults.has(link)) {
          link.setAttribute('href', hrefDefaults.get(link)); hrefDefaults.delete(link);
        }
      }
    }
  }
}

function processText(node, affected) {
  const parent = node.parentElement;
  if (!parent || parent.matches('script,style,noscript,textarea,option,svg,path')) return;
  // Audience names and messages remain verbatim, including when they repeat editorial text.
  if (parent.closest('#chat-messages') && !parent.matches('#chat-messages > .empty')) return;
  update(node, 'text', node.data, parent);
  for (let current = parent; current && (current === parent || !current.matches('section,form,main,body,header,footer')); current = current.parentElement) {
    if (current.matches(textParents)) affected.add(current);
  }
}

function processElement(el, affected) {
  for (const attribute of observedAttributes) {
    if (el.hasAttribute(attribute)) update(el, attribute, el.getAttribute(attribute), el);
  }
  if (el.hasAttribute(hiddenAttribute)) affected.add(el);
}

function scan(node, affected) {
  if (node.nodeType === 3) { processText(node, affected); return; }
  if (node.nodeType !== 1) return;
  processElement(node, affected);
  const walk = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode(child) {
      return child.nodeType === 1 && child.matches('script,style,noscript,svg,textarea,#chat-messages > :not(.empty)') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    }
  });
  while (walk.nextNode()) {
    if (walk.currentNode.nodeType === 3) processText(walk.currentNode, affected);
    else processElement(walk.currentNode, affected);
  }
}

function setVisibility(elements) {
  for (const element of elements) {
    // A field that was empty in the original may be a live status placeholder.
    // Only collapse blocks deliberately cleared by the editor.
    let empty = false;
    if (!element.textContent.trim() && !element.querySelector('input,textarea,button,a,img,video')) {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        if (tracked.get(walker.currentNode)?.get('text')?.rendered === '') { empty = true; break; }
      }
    }
    element.toggleAttribute(hiddenAttribute, empty);
  }
}

function watch(fields) {
  if (!fields.length) return;
  observer ??= new MutationObserver(records => {
    const affected = new Set(), added = new Set();
    for (const record of records) {
      if (record.type === 'attributes') processElement(record.target, affected);
      else if (record.type === 'characterData') processText(record.target, affected);
      else {
        if (record.target.nodeType === 1 && record.target.hasAttribute(hiddenAttribute)) affected.add(record.target);
        for (const node of record.addedNodes) added.add(node);
      }
    }
    for (const node of added) if (node.isConnected) scan(node, affected);
    setVisibility(affected);
  });
  const roots = new Set();
  for (const field of fields) {
    const rootId = field.key.split('.')[0];
    const siteSection = document.getElementById(rootId);
    // Most mutations are contained in their existing section, including not-yet-rendered cards.
    let root = siteSection || document.body;
    if (field.selector.startsWith('#quiz-dialog')) root = document.getElementById('quiz-dialog');
    else if (field.selector.startsWith('#dialog-') || field.selector.startsWith('#info-dialog')) root = document.getElementById('info-dialog');
    else if (field.selector === '#toast') root = document.getElementById('toast');
    else if (rootId === 'header') root = document.querySelector('header');
    else if (rootId === 'head') root = document.head;
    else if (field.selector === '.intro-audio-hint') root = document.body;
    roots.add(root || document.body);
  }
  for (const root of roots) {
    if (root !== document.body && roots.has(document.body) && document.body.contains(root)) continue;
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: observedAttributes });
  }
}

/** Safe to call before and after the core application creates its dynamic controls. */
export async function applySiteCopy(edits = {}) {
  if (!edits || typeof edits !== 'object' || Array.isArray(edits)) edits = {};
  const signature = JSON.stringify(edits);
  const currentRevision = ++revision;
  if (signature === previousSignature) return;
  if (previousSignature === null && !Object.keys(edits).length && !catalogPromise) {
    previousSignature = signature;
    return;
  }
  catalogPromise ??= fetch('/copy-catalog.json', { cache: 'no-cache' }).then(response => {
    if (!response.ok) throw new Error('Не удалось загрузить редакторские подписи.');
    return response.json();
  }).catch(error => { catalogPromise = null; throw error; });
  const catalog = await catalogPromise;
  if (!document.body) await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  if (currentRevision !== revision) return;
  observer?.disconnect();
  const fields = indexFields(catalog, edits);
  if (!document.getElementById('editor-copy-style')) {
    const style = document.createElement('style');style.id='editor-copy-style';style.textContent='[data-editor-empty]{display:none!important}';document.head.append(style);
  }
  const affected = new Set();
  scan(document.head, affected); scan(document.body, affected);
  setVisibility(affected); watch(fields);
  previousSignature = signature;
}
