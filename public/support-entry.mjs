const button = document.querySelector('#open-support');
const widget = document.querySelector('megapolis-support');
const status = document.querySelector('#support-entry-status');
const moduleUrl = new URL(document.querySelector('#support-widget-preload').href);

let launcher;
let expanded = false;
let openRequested = false;
let moduleFailed = false;
let slowMessage;
button.setAttribute('aria-expanded', 'false');

function showStatus(message) {
  status.textContent = message;
  status.hidden = false;
}

function loadModule(retry = false) {
  moduleFailed = false;
  const source = new URL(moduleUrl);
  if (retry) source.searchParams.set('retry', Date.now());
  const script = document.createElement('script');
  script.type = 'module';
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = source.href;
  function unavailable() {
    script.remove();
    moduleFailed = true;
    clearTimeout(slowMessage);
    if (openRequested) {
      openRequested = false;
      showStatus('Не удалось загрузить поддержку. Попробуйте ещё раз.');
    }
  }
  script.addEventListener('error', unavailable, {once: true});
  script.addEventListener('load', () => {
    if (!customElements.get('megapolis-support')) unavailable();
  }, {once: true});
  document.head.append(script);
}

function syncLauncher() {
  // The released widget has an open shadow root but no public open() method.
  launcher = widget.shadowRoot.querySelector('button.launcher[aria-expanded]');
  if (!launcher) return;
  launcher.style.setProperty('display', 'none', 'important');
  const isOpen = launcher.getAttribute('aria-expanded') === 'true';
  if (expanded && !isOpen) button.focus({preventScroll: true});
  if (expanded !== isOpen) button.setAttribute('aria-expanded', String(isOpen));
  expanded = isOpen;

  clearTimeout(slowMessage);
  status.hidden = true;
  if (openRequested) {
    openRequested = false;
    if (!expanded) launcher.click();
  }
}

button.addEventListener('click', () => {
  if (launcher) {
    launcher.click();
    return;
  }
  if (openRequested) return;
  openRequested = true;
  showStatus('Загружаем поддержку…');
  slowMessage = setTimeout(() => showStatus('Поддержка загружается дольше обычного…'), 3000);
  if (moduleFailed) loadModule(true);
});

customElements.whenDefined('megapolis-support').then(() => {
  if (!widget.shadowRoot) return;
  new MutationObserver(syncLauncher).observe(widget.shadowRoot, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['aria-expanded'],
  });
  syncLauncher();
});

loadModule();
