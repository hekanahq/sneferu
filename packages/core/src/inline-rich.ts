import { safeUrl } from './escape';

const KEEP = new Set(['b', 'i', 'em', 'strong', 'a', 'br']);
const TAG = /<(\/?)([A-Za-z][A-Za-z0-9]*)((?:\s+[^<>]*?)?)\s*(\/?)>/y;
const HREF = /\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/i;
const unesc = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const escAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Inline rich text: only `b`, `i`, `em`, `strong`, `a` and `br` survive. Every other tag is written
 * out as text, attributes are dropped (an `a` keeps a checked `href` and gets `rel="noopener"`),
 * and tags that are left open are closed, so the result can sit inside any inline or block parent.
 */
export function sanitizeInlineRich(html: string): string {
  if (typeof html !== 'string' || html === '') return '';
  const out: string[] = [];
  const open: string[] = [];
  let i = 0;
  while (i < html.length) {
    const ch = html[i]!;
    if (ch !== '<') {
      out.push(ch === '>' ? '&gt;' : ch);
      i += 1;
      continue;
    }
    TAG.lastIndex = i;
    const m = TAG.exec(html);
    const name = m ? m[2]!.toLowerCase() : '';
    if (!m || !KEEP.has(name)) {
      out.push('&lt;');
      i += 1;
      continue;
    }
    i = TAG.lastIndex;
    if (m[1] === '/') {
      if (name === 'br') continue;
      const at = open.lastIndexOf(name);
      if (at < 0) continue;
      while (open.length > at) out.push(`</${open.pop()}>`);
      continue;
    }
    if (name === 'br') { out.push('<br>'); continue; }
    if (name === 'a') {
      const h = HREF.exec(m[3] ?? '');
      const href = h ? safeUrl(unesc(h[1] ?? h[2] ?? '')) : '#';
      open.push('a');
      out.push(href === '#' ? '<a>' : `<a href="${escAttr(href)}" rel="noopener">`);
      continue;
    }
    open.push(name);
    out.push(`<${name}>`);
  }
  while (open.length) out.push(`</${open.pop()}>`);
  return out.join('');
}
