import katex from 'katex';
import { splitOnMath } from './math.js';

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Renders plain text with LaTeX expressions replaced by KaTeX HTML.
// Non-math text is HTML-escaped and newlines are converted to <br>.
export function renderLatex(text) {
  return splitOnMath(text)
    .map((part) => {
      if (part.type === 'text') {
        return escapeHtml(part.content).replace(/\n/g, '<br>');
      }
      const el = document.createElement('span');
      try {
        katex.render(part.math, el, {
          displayMode: part.display,
          throwOnError: false,
          strict: false,
        });
      } catch {
        el.textContent = part.raw;
      }
      return el.outerHTML;
    })
    .join('');
}
