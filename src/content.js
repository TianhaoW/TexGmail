import katex from 'katex';
import './preview.css';
import { initComposeWatcher } from './compose.js';
import { containsMath, splitOnMath } from './math.js';

const RENDERED_ATTR = 'data-tex-rendered';
const ENABLED_KEY = 'texGmailEnabled';

const EMAIL_BODY_SELECTOR = '.a3s';
const EDITABLE_SELECTOR = '[contenteditable="true"]';

let isEnabled = true;

chrome.storage.sync.get([ENABLED_KEY], (result) => {
  isEnabled = result[ENABLED_KEY] !== false;
  if (isEnabled) processAllEmails();
});

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'SET_ENABLED') {
    isEnabled = message.enabled;
    if (isEnabled) processAllEmails();
  }
});

// ── Received-email processing ─────────────────────────────────────────────────

function processAllEmails() {
  document.querySelectorAll(EMAIL_BODY_SELECTOR).forEach(tryProcess);
}

function tryProcess(el) {
  if (el.hasAttribute(RENDERED_ATTR)) return;
  if (el.closest(EDITABLE_SELECTOR)) return;
  el.setAttribute(RENDERED_ATTR, 'true');
  renderMathInElement(el);
}

function renderMathInElement(root) {
  collectTextNodes(root).forEach(replaceMathInNode);
}

function collectTextNodes(root) {
  const result = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE'].includes(parent.tagName)) {
        return NodeFilter.FILTER_REJECT;
      }
      if (parent.closest('.katex')) return NodeFilter.FILTER_REJECT;
      return containsMath(node.textContent)
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_SKIP;
    },
  });
  while (walker.nextNode()) result.push(walker.currentNode);
  return result;
}

function replaceMathInNode(textNode) {
  const parts = splitOnMath(textNode.textContent);
  if (parts.length === 0 || (parts.length === 1 && parts[0].type === 'text')) return;

  const fragment = document.createDocumentFragment();
  for (const part of parts) {
    if (part.type === 'text') {
      if (part.content) fragment.appendChild(document.createTextNode(part.content));
    } else {
      const span = document.createElement('span');
      try {
        katex.render(part.math, span, {
          displayMode: part.display,
          throwOnError: false,
          strict: false,
        });
      } catch {
        span.textContent = part.raw;
      }
      fragment.appendChild(span);
    }
  }
  textNode.parentNode?.replaceChild(fragment, textNode);
}

// ── DOM observer ──────────────────────────────────────────────────────────────

new MutationObserver((mutations) => {
  if (!isEnabled) return;
  for (const { addedNodes } of mutations) {
    for (const node of addedNodes) {
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      if (node.matches?.(EMAIL_BODY_SELECTOR)) tryProcess(node);
      else node.querySelectorAll?.(EMAIL_BODY_SELECTOR).forEach(tryProcess);
    }
  }
}).observe(document.body, { childList: true, subtree: true });

// ── Compose live preview ───────────────────────────────────────────────────────

initComposeWatcher();
