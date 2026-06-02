// Matches (priority order): $$...$$ → \[...\] → $...$ → \(...\)
export const MATH_RE =
  /(\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([^$\n]+?)\$|\\\(([\s\S]+?)\\\))/g;

export function containsMath(text) {
  MATH_RE.lastIndex = 0;
  return MATH_RE.test(text);
}

export function splitOnMath(text) {
  const parts = [];
  const regex = new RegExp(MATH_RE.source, 'g');
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', content: text.slice(lastIndex, match.index) });
    }
    const full = match[1];
    let math, display;
    if (full.startsWith('$$'))        { math = match[2]; display = true;  }
    else if (full.startsWith('\\['))  { math = match[3]; display = true;  }
    else if (full.startsWith('$'))    { math = match[4]; display = false; }
    else                              { math = match[5]; display = false; }
    parts.push({ type: 'math', math, display, raw: full });
    lastIndex = match.index + full.length;
  }

  if (lastIndex < text.length) {
    parts.push({ type: 'text', content: text.slice(lastIndex) });
  }
  return parts;
}
