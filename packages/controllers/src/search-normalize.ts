/**
 * Search-key normalisation shared by the predictive search controller and the store's search
 * endpoint (which keeps its own copy and the same test vectors): lower case, Arabic letter
 * variants folded, diacritics and tatweel dropped, Arabic-Indic digits turned into 0-9.
 *
 *   أ إ آ ٱ -> ا     ة -> ه     ى -> ي     tashkeel, dagger alef, tatweel -> (removed)
 */
const FOLD: Record<string, string> = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ة': 'ه', 'ى': 'ي' };
const DROP = /[ؐ-ًؚ-ٰٟۖ-ۜ۟-۪ۨ-ۭـ]/;

/** Maps one source character to its search form ('' when it is dropped). */
export function foldChar(ch: string): string {
  if (DROP.test(ch)) return '';
  const f = FOLD[ch];
  if (f !== undefined) return f;
  const code = ch.charCodeAt(0);
  if (code >= 0x0660 && code <= 0x0669) return String(code - 0x0660);
  if (code >= 0x06f0 && code <= 0x06f9) return String(code - 0x06f0);
  return ch.toLowerCase();
}

export function normalizeSearch(input: string): string {
  let out = '';
  for (const ch of String(input ?? '').normalize('NFC')) out += foldChar(ch);
  return out.replace(/\s+/g, ' ').trim();
}

/** Ranges `[start, end)` of `text` whose normalised form matches `query`, for highlighting. */
export function matchRanges(text: string, query: string): Array<[number, number]> {
  const q = normalizeSearch(query);
  if (!q) return [];
  let folded = '';
  const starts: number[] = [];
  const ends: number[] = [];
  let at = 0;
  for (const ch of String(text ?? '').normalize('NFC')) {
    const f = foldChar(ch);
    for (let i = 0; i < f.length; i++) {
      starts.push(at);
      ends.push(at + ch.length);
    }
    folded += f;
    at += ch.length;
  }
  const out: Array<[number, number]> = [];
  let from = 0;
  while (from <= folded.length - q.length) {
    const i = folded.indexOf(q, from);
    if (i < 0) break;
    out.push([starts[i]!, ends[i + q.length - 1]!]);
    from = i + q.length;
  }
  return out;
}
