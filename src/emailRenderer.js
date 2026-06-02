import { splitOnMath, containsMath } from './math.js';

// Render LaTeX to a hosted PNG via CodeCogs' free API.
// The receiver's email client loads the image from an external URL, which
// Gmail preserves — unlike data: URIs, which Gmail strips before sending.
const CODECOGS = 'https://latex.codecogs.com/png.image?';

function mathToImgTag(math, display) {
  const url = CODECOGS + encodeURIComponent(math);
  const alt = math.replace(/"/g, '&quot;');
  const style = display
    ? 'display:block;margin:0.4em auto;max-width:100%;'
    : 'display:inline;vertical-align:middle;';
  return `<img src="${url}" alt="${alt}" style="${style}border:none;" />`;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function renderLatexForEmail(text) {
  return splitOnMath(text)
    .map((part) =>
      part.type === 'text'
        ? escapeHtml(part.content).replace(/\n/g, '<br>')
        : mathToImgTag(part.math, part.display)
    )
    .join('');
}

// Called on compose-window open. No-op now that we use external URLs
// instead of the previous embedded-font canvas approach.
export function warmupEmailRenderer() {}

export { containsMath };
