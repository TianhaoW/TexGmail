import { renderLatex } from './renderer.js';
import { renderLatexForEmail, containsMath } from './emailRenderer.js';

const COMPOSE_SELECTOR = '.Am.Al.editable';
const PANEL_WIDTH = 420; // px
const PANEL_GAP = 8;     // px gap between compose window and preview panel
const SEND_SEL = '[data-tooltip*="Send"], [aria-label*="Send"], .aoO';

export function initComposeWatcher() {
  document.querySelectorAll(COMPOSE_SELECTOR).forEach(initCompose);

  new MutationObserver((mutations) => {
    for (const { addedNodes } of mutations) {
      for (const node of addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (node.matches?.(COMPOSE_SELECTOR)) initCompose(node);
        node.querySelectorAll?.(COMPOSE_SELECTOR).forEach(initCompose);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
}

// Find the compose window by walking up from composeEl until we reach an
// ancestor that also contains btn — that ancestor IS the compose popup.
function findComposeWindow(composeEl, btn) {
  let cur = composeEl.parentElement;
  while (cur && cur !== document.body) {
    if (cur.contains(btn)) return cur;
    cur = cur.parentElement;
  }
  return null;
}

function initCompose(composeEl) {
  if (composeEl.dataset.texPreview) return;
  composeEl.dataset.texPreview = 'true';

  // ── Preview button ─────────────────────────────────────────────────────────
  const btn = document.createElement('div');
  btn.className = 'tex-preview-btn';
  btn.setAttribute('role', 'button');
  btn.setAttribute('tabindex', '0');
  btn.setAttribute('title', 'Toggle LaTeX preview (TeX for Gmail)');
  btn.innerHTML =
    `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">` +
    `<path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 ` +
    `11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 ` +
    `2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/>` +
    `</svg><span>Preview</span>`;

  const bottomBar =
    composeEl.closest('form')?.querySelector('.btC') ||
    composeEl.closest('.nH')?.querySelector('.btC') ||
    composeEl.closest('[role="dialog"]')?.querySelector('.btC');

  if (bottomBar) bottomBar.prepend(btn);
  else composeEl.insertAdjacentElement('beforebegin', btn);

  // ── Send TeX button ────────────────────────────────────────────────────────
  const sendTexBtn = document.createElement('div');
  sendTexBtn.className = 'tex-send-btn';
  sendTexBtn.setAttribute('role', 'button');
  sendTexBtn.setAttribute('tabindex', '0');
  sendTexBtn.setAttribute('title', 'Convert LaTeX to images and send (TeX for Gmail)');
  sendTexBtn.innerHTML =
    `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">` +
    `<path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>` +
    `</svg><span>Send TeX</span>`;
  btn.insertAdjacentElement('afterend', sendTexBtn);

  // Find the nearest ancestor that contains Gmail's send button
  // (.btC sits outside the <form>, so we search upward dynamically)
  let sendContainer = null;
  {
    let el = composeEl.parentElement;
    while (el && el !== document.body) {
      if (el.querySelector(SEND_SEL)) { sendContainer = el; break; }
      el = el.parentElement;
    }
  }

  sendTexBtn.addEventListener('mousedown', (e) => {
    e.preventDefault(); // keep focus in compose area
    const text = composeEl.innerText || '';

    if (containsMath(text)) {
      try {
        const html = renderLatexForEmail(text);
        composeEl.focus();
        document.execCommand('selectAll', false, null);
        document.execCommand('insertHTML', false, html);
      } catch {
        // Conversion failed — fall through and send with raw LaTeX
      }
    }

    const gmailSendBtn = (sendContainer || document.body).querySelector(SEND_SEL);
    if (gmailSendBtn) gmailSendBtn.click();
  });

  // Now btn is in the DOM — find the compose window via common ancestor
  const composeWindow = findComposeWindow(composeEl, btn);

  // ── Floating panel (always appended to body) ───────────────────────────────
  const panel = document.createElement('div');
  panel.className = 'tex-preview-panel tex-preview-panel--floating';
  document.body.appendChild(panel);

  // ── Position tracking via RAF loop ─────────────────────────────────────────
  let rafId = null;
  let lastTop = -1, lastLeft = -1, lastHeight = -1;

  function updatePosition() {
    const ref = composeWindow || composeEl;
    const rect = ref.getBoundingClientRect();
    if (rect.top === lastTop && rect.left === lastLeft && rect.height === lastHeight) return;
    lastTop = rect.top; lastLeft = rect.left; lastHeight = rect.height;
    const left = Math.max(8, rect.left - PANEL_WIDTH - PANEL_GAP);
    panel.style.top    = rect.top    + 'px';
    panel.style.left   = left        + 'px';
    panel.style.width  = PANEL_WIDTH + 'px';
    panel.style.height = rect.height + 'px';
  }

  function startTracking() {
    if (rafId !== null) return;
    (function tick() {
      updatePosition();
      rafId = requestAnimationFrame(tick);
    })();
  }

  function stopTracking() {
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    lastTop = lastLeft = lastHeight = -1;
  }

  // ── Content rendering ──────────────────────────────────────────────────────
  function updateContent() {
    if (!panel.classList.contains('tex-preview-panel--visible')) return;
    panel.innerHTML = renderLatex(composeEl.innerText || '');
  }

  // ── Toggle ─────────────────────────────────────────────────────────────────
  btn.addEventListener('mousedown', (e) => {
    e.preventDefault(); // keep focus in compose area
    const nowVisible = panel.classList.toggle('tex-preview-panel--visible');
    btn.classList.toggle('tex-preview-btn--active', nowVisible);
    if (nowVisible) {
      updatePosition();
      startTracking();
      updateContent();
    } else {
      stopTracking();
    }
  });

  composeEl.addEventListener('input', updateContent);

  // ── Cleanup when compose window is closed ──────────────────────────────────
  new MutationObserver(() => {
    if (!document.body.contains(composeEl)) {
      panel.remove();
      stopTracking();
    }
  }).observe(document.body, { childList: true, subtree: true });
}
