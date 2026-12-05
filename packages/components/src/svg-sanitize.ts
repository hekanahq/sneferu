/**
 * Sanitises an SVG illustration for inline use.
 *
 * It is an allow-list rebuild, not a filter: the input is tokenised, every element and
 * attribute is checked against a list of drawing primitives, and the output is written
 * from the pieces that passed. Scripts, `<style>`, `<foreignObject>`, `<image>`, `<a>`,
 * animation, filters, event handlers, `style` attributes, external references and
 * anything that is not a `#fragment` link are gone. Returns `null` when there is nothing
 * safe to draw (no `<svg>` root, too big, or not well formed).
 */

const MAX_CHARS = 40_000;
const MAX_ELEMENTS = 800;
const MAX_DEPTH = 24;

const ELEMENTS: Record<string, string> = Object.fromEntries(
  ['svg', 'g', 'defs', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask', 'pattern', 'symbol', 'use', 'title', 'desc', 'text', 'tspan'].map((n) => [n.toLowerCase(), n]),
);
const TEXT_ELEMENTS = new Set(['title', 'desc', 'text', 'tspan']);

const ATTRS: Record<string, string> = Object.fromEntries(
  [
    'width', 'height', 'viewBox', 'preserveAspectRatio', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset',
    'stroke-opacity', 'fill-opacity', 'fill-rule', 'clip-rule', 'opacity', 'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'fx', 'fy', 'points', 'transform', 'id', 'class',
    'offset', 'stop-color', 'stop-opacity', 'gradientUnits', 'gradientTransform', 'patternUnits', 'patternContentUnits', 'patternTransform', 'clipPathUnits', 'maskUnits', 'maskContentUnits',
    'clip-path', 'mask', 'href', 'xlink:href', 'font-size', 'font-family', 'font-weight', 'text-anchor', 'dominant-baseline', 'dx', 'dy', 'spreadMethod', 'vector-effect', 'display', 'visibility',
  ].map((n) => [n.toLowerCase(), n]),
);

const TAG = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<![^>]*>|<(\/?)([A-Za-z][A-Za-z0-9:_-]*)((?:\s+[^\s=>/"']+(?:\s*=\s*(?:"[^"]*"|'[^']*'))?)*)\s*(\/?)>/g;
const ATTR = /([^\s=>/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g;

const escText = (s: string) => s.replace(/&(?!amp;|lt;|gt;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

function safeValue(name: string, raw: string): string | null {
  const v = raw.trim();
  if (v.length > (name === 'd' || name === 'points' ? 8000 : 400)) return null;
  if (/[<>`\\]/.test(v) || /[\u0000-\u001f\u007f]/.test(v) || v.includes('&')) return null;
  if (/javascript:|data:|vbscript:|expression\s*\(|@import/i.test(v)) return null;
  if (name === 'href' || name === 'xlink:href') return /^#[A-Za-z][\w:-]{0,63}$/.test(v) ? v : null;
  if (name === 'id' || name === 'class') return /^[A-Za-z0-9_: -]{1,100}$/.test(v) ? v : null;
  if (name === 'font-family') return /^[\w\s,'-]{1,100}$/.test(v) ? v.replace(/'/g, '') : null;
  const urls = v.match(/url\([^)]*\)/gi) ?? [];
  if (urls.some((u) => !/^url\(\s*#[A-Za-z][\w:-]{0,63}\s*\)$/i.test(u))) return null;
  if (/url\(/i.test(v) && !['fill', 'stroke', 'clip-path', 'mask'].includes(name)) return null;
  return v;
}

export function sanitizeSvg(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const src = input.trim();
  if (src === '' || src.length > MAX_CHARS) return null;
  let out = '';
  let last = 0;
  let count = 0;
  let skip = 0;
  let sawRoot = false;
  let closedRoot = false;
  const stack: string[] = [];
  const text = (chunk: string) => {
    if (skip > 0 || stack.length === 0 || !TEXT_ELEMENTS.has(stack[stack.length - 1]!.toLowerCase())) return;
    const t = chunk.replace(/\s+/g, ' ');
    if (t.trim() !== '') out += escText(t.length > 300 ? t.slice(0, 300) : t);
  };
  for (const m of src.matchAll(TAG)) {
    const at = m.index!;
    if (closedRoot && src.slice(last, at).trim() !== '') return null;
    text(src.slice(last, at));
    last = at + m[0].length;
    if (m[2] === undefined) continue;
    const closing = m[1] === '/';
    const name = m[2].toLowerCase();
    const selfClose = m[4] === '/';
    const known = ELEMENTS[name];
    if (skip > 0) {
      if (!closing && !selfClose) skip++;
      else if (closing) skip--;
      continue;
    }
    if (closing) {
      if (stack.length === 0 || stack[stack.length - 1]!.toLowerCase() !== name) return null;
      out += `</${stack.pop()}>`;
      if (stack.length === 0) closedRoot = true;
      continue;
    }
    if (closedRoot) return null;
    if (!sawRoot && known !== 'svg') return null;
    if (known === undefined) { if (!selfClose) skip = 1; continue; }
    if (known === 'svg' && sawRoot) { if (!selfClose) skip = 1; continue; }
    if (++count > MAX_ELEMENTS || stack.length >= MAX_DEPTH) return null;
    let attrs = '';
    const seen = new Set<string>();
    const isRoot = !sawRoot;
    for (const a of m[3]!.matchAll(ATTR)) {
      const an = ATTRS[a[1]!.toLowerCase()];
      if (an === undefined || seen.has(an)) continue;
      const v = safeValue(an, a[2] ?? a[3] ?? '');
      if (v === null) continue;
      if (isRoot && (an === 'id' || an === 'class')) continue;
      seen.add(an);
      attrs += ` ${an}="${escAttr(v)}"`;
    }
    if (isRoot) {
      sawRoot = true;
      if (!seen.has('viewBox') && !(seen.has('width') && seen.has('height'))) return null;
      attrs = `${seen.has('viewBox') ? attrs.replace(/ (?:width|height)="[^"]*"/g, '') : attrs} xmlns="http://www.w3.org/2000/svg" focusable="false" aria-hidden="true"`;
    }
    if (selfClose) out += `<${known}${attrs}/>`;
    else { out += `<${known}${attrs}>`; stack.push(known); }
  }
  if (!sawRoot || stack.length !== 0 || skip !== 0) return null;
  if (src.slice(last).trim() !== '') return null;
  return out;
}
