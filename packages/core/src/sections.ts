/**
 * Section rendering: the contract between `hekana.sections.render(ids)` in the browser and a storefront that
 * answers `?sections=a,b` (JSON `{id: html}`) or `?section_id=x` (the bare section HTML) on any page URL.
 *
 * The rules live here so the browser helper and every host agree: at most `SECTION_RENDER_MAX` sections a call,
 * ids are the `data-hk-section` ids the page carries, and a returned section is exactly its slice of the full page.
 */

export const SECTION_RENDER_MAX = 5;
export const SECTION_PARAM = 'sections';
export const SECTION_ID_PARAM = 'section_id';

const SECTION_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/;

export type SectionRequest =
  | { ok: true; ids: string[]; single: boolean }
  | { ok: false; reason: 'none' | 'too_many' | 'invalid' };

/** Reads `sections` / `section_id` from a query. `sections` wins when both are present. */
export function parseSectionRequest(sections: string | null | undefined, sectionId?: string | null): SectionRequest {
  const single = (sections ?? '') === '' && (sectionId ?? '') !== '';
  const raw = single ? sectionId! : sections ?? '';
  if (raw === '') return { ok: false, reason: 'none' };
  const ids: string[] = [];
  for (const part of raw.split(',')) {
    const id = part.trim();
    if (id === '') continue;
    if (!SECTION_ID.test(id)) return { ok: false, reason: 'invalid' };
    if (!ids.includes(id)) ids.push(id);
  }
  if (ids.length === 0) return { ok: false, reason: 'none' };
  if (ids.length > SECTION_RENDER_MAX) return { ok: false, reason: 'too_many' };
  if (single && ids.length !== 1) return { ok: false, reason: 'invalid' };
  return { ok: true, ids, single };
}

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const TAG = /<(\/?)([A-Za-z][A-Za-z0-9-]*)\b[^>]*?(\/?)>/g;

/**
 * The outer HTML of the element carrying `data-hk-section="<id>"`, cut out of a full rendered page; `null` when
 * the page has no such section. Runs on the renderer's own output (attribute values are escaped, so a `>` inside
 * one cannot end a tag early). The first match wins, as the editor treats ids as unique per page.
 */
export function extractSection(html: string, id: string): string | null {
  const needle = `data-hk-section="${id.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`;
  let from = 0;
  for (;;) {
    const at = html.indexOf(needle, from);
    if (at < 0) return null;
    const open = html.lastIndexOf('<', at);
    if (open < 0 || html.slice(open, at).includes('>')) { from = at + needle.length; continue; }
    TAG.lastIndex = open;
    const first = TAG.exec(html);
    if (!first || first.index !== open || first[1] === '/') { from = at + needle.length; continue; }
    const name = (first[2] ?? '').toLowerCase();
    if (VOID.has(name) || first[3] === '/') return first[0];
    let depth = 1;
    let m: RegExpExecArray | null;
    while ((m = TAG.exec(html))) {
      if ((m[2] ?? '').toLowerCase() !== name || m[3] === '/') continue;
      depth += m[1] === '/' ? -1 : 1;
      if (depth === 0) return html.slice(open, m.index + m[0].length);
    }
    return null;
  }
}

export function extractSections(html: string, ids: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of ids) {
    const s = extractSection(html, id);
    if (s !== null) out[id] = s;
  }
  return out;
}
