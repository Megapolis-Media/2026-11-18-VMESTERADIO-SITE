const button = document.querySelector('#open-support');
const widget = document.querySelector('#footer-support');
const status = document.querySelector('#support-entry-status');
const moduleUrl = new URL(document.querySelector('#support-widget-preload').href);

const footerStyles = new CSSStyleSheet();
footerStyles.replaceSync(`
  :host { --green: var(--support-accent, #005138); }
  .widget { position: static; display: block; width: auto; }
  .chat-panel {
    --panel-side: max(24px, env(safe-area-inset-right));
    --panel-bottom: calc(max(24px, env(safe-area-inset-bottom)) + 100px);
    position: fixed;
    z-index: 1000;
    inset-inline-end: var(--panel-side);
    bottom: var(--panel-bottom);
    width: min(404px, calc(100% - 48px));
    max-height: calc(100dvh - var(--panel-bottom) - 12px);
  }
  @media (max-width: 600px) {
    .chat-panel {
      --panel-side: max(10px, env(safe-area-inset-right));
      --panel-bottom: calc(max(12px, env(safe-area-inset-bottom)) + 76px);
      width: calc(100% - var(--panel-side) - max(10px, env(safe-area-inset-left)));
    }
  }
  @media (max-height: 420px) {
    .widget:has(.chat-panel--thread) .launcher { display: inline-flex; }
  }
`);

let openRequested = false;
let moduleFailed = false;
let slowMessage;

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

function showLauncher(launcher) {
  const restoreFocus = document.activeElement === button;
  widget.hidden = false;
  button.hidden = true;
  clearTimeout(slowMessage);
  status.hidden = true;
  if (openRequested) {
    openRequested = false;
    launcher.click();
  } else if (restoreFocus) launcher.focus({preventScroll: true});
}

button.addEventListener('click', () => {
  if (openRequested) return;
  openRequested = true;
  showStatus('Загружаем поддержку…');
  slowMessage = setTimeout(() => showStatus('Поддержка загружается дольше обычного…'), 3000);
  if (moduleFailed) loadModule(true);
});

customElements.whenDefined('megapolis-support').then(() => {
  const shadow = widget.shadowRoot;
  if (!shadow) return;
  shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, footerStyles];
  const observer = new MutationObserver(findLauncher);
  function findLauncher() {
    const launcher = shadow.querySelector('button.launcher');
    if (!launcher) return;
    observer.disconnect();
    showLauncher(launcher);
  }
  observer.observe(shadow, {childList: true, subtree: true});
  findLauncher();
});

loadModule();
