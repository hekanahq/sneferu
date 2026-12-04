/**
 * Shared bits of the two lexers (the compiler lexer and the formatter's
 * concrete-syntax lexer) for Liquid-style tags.
 */

/**
 * The text of a `{{ }}` / `{% %}` tag without Liquid's whitespace-control
 * dashes: `{%- if x -%}` reads as `if x`. Whitespace in a Sneferu template is
 * automatic, so the dashes carry no meaning here; they are accepted so that
 * pasted Liquid parses. A leading dash is kept when it starts a negative number
 * (`{{ -1 }}` is written with a space, `{{-1}}` stays a number).
 */
export function tagInner(raw: string): string {
  let s = raw;
  if (s.startsWith('-') && !/^-[\d.]/.test(s)) s = s.slice(1);
  if (s.endsWith('-')) s = s.slice(0, -1);
  return s.trim();
}

const OPEN_COMMENT = /\{%-?\s*(comment|endcomment)\s*-?%\}/g;
const END_RAW = /\{%-?\s*endraw\s*-?%\}/g;

/**
 * Where the block that starts at `from` (just after `{% comment %}` or
 * `{% raw %}`) ends: the offsets of its closing tag, or null when it is never
 * closed. `comment` blocks nest, `raw` blocks do not.
 */
export function blockEnd(src: string, from: number, kind: 'comment' | 'raw'): { start: number; end: number } | null {
  if (kind === 'raw') {
    END_RAW.lastIndex = from;
    const m = END_RAW.exec(src);
    return m ? { start: m.index, end: m.index + m[0].length } : null;
  }
  OPEN_COMMENT.lastIndex = from;
  let depth = 1;
  for (let m = OPEN_COMMENT.exec(src); m; m = OPEN_COMMENT.exec(src)) {
    depth += m[1] === 'comment' ? 1 : -1;
    if (depth === 0) return { start: m.index, end: m.index + m[0].length };
  }
  return null;
}

/** `{% # note %}`, Liquid's one-line comment. */
export const isInlineComment = (inner: string): boolean => inner.startsWith('#');

/** Escape text taken from a `{% raw %}` block so it prints as written. */
export const escapeRawText = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
