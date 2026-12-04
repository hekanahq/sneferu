// Release notes between two versions: GitHub Releases first, then the published CHANGELOG.

import { compareSemver, parseSemver } from './semver';
import type { FetchFn } from './registry';

export const REPO = 'hekanahq/sneferu';
export const RELEASES_URL = `https://github.com/${REPO}/releases`;
export const CHANGELOG_URL = `https://github.com/${REPO}/blob/main/packages/sneferu/CHANGELOG.md`;
const RELEASES_API = `https://api.github.com/repos/${REPO}/releases?per_page=50`;
const CHANGELOG_RAW = `https://raw.githubusercontent.com/${REPO}/main/packages/sneferu/CHANGELOG.md`;

export const MAX_NOTE_LINES = 15;

export interface Notes { text: string; url: string }

interface GhRelease { tag_name?: string; name?: string; body?: string; html_url?: string; draft?: boolean }

async function getText(url: string, f: FetchFn, accept: string, timeoutMs: number): Promise<string | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await f(url, { signal: ctl.signal, headers: { accept, 'user-agent': 'sneferu-cli' } });
    return res.ok ? await res.text() : null;
  } catch { return null; } finally { clearTimeout(timer); }
}

const inRange = (v: string, from: string, to: string) => compareSemver(v, from) > 0 && compareSemver(v, to) <= 0;

/** `@hekana/sneferu@0.13.0`, `v0.13.0` and `0.13.0` are the CLI's releases; tags of other packages are not. */
function versionOfTag(tag: string): string | null {
  const m = /^(?:@hekana\/sneferu@|v)?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/.exec(tag.trim());
  return m?.[1] && parseSemver(m[1]) ? m[1] : null;
}

/** Sections of a changesets CHANGELOG ("## 0.13.0" headings) strictly after `from`, up to and including `to`. */
export function changelogBetween(md: string, from: string, to: string): string {
  const out: string[] = [];
  let keep = false;
  for (const line of md.split(/\r?\n/)) {
    const h = /^##\s+(\S+)/.exec(line);
    if (h) {
      const v = versionOfTag(h[1] ?? '');
      keep = v !== null && inRange(v, from, to);
      if (keep) out.push(`${v}`);
      continue;
    }
    if (keep) out.push(line);
  }
  return out.join('\n');
}

/** Trim to a handful of readable lines: drop blank runs and markdown heading marks, then cap. */
export function capLines(text: string, max = MAX_NOTE_LINES): { lines: string[]; truncated: boolean } {
  const all: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^#{1,6}\s+/, '').replace(/\s+$/, '');
    if (!line.trim()) { if (all.length && all[all.length - 1] !== '') all.push(''); continue; }
    all.push(line);
  }
  while (all.length && all[all.length - 1] === '') all.pop();
  return { lines: all.slice(0, max), truncated: all.length > max };
}

export async function fetchReleaseNotes(from: string, to: string, o: { fetch?: FetchFn; timeoutMs?: number } = {}): Promise<Notes | null> {
  const f = o.fetch ?? fetch;
  const t = o.timeoutMs ?? 5000;
  try {
    const body = await getText(RELEASES_API, f, 'application/vnd.github+json', t);
    if (body) {
      const list = JSON.parse(body) as GhRelease[];
      const seen = new Set<string>();
      const picked: { v: string; r: GhRelease }[] = [];
      for (const r of Array.isArray(list) ? list : []) {
        const v = versionOfTag(r.tag_name ?? '');
        if (!v || r.draft || seen.has(v) || !inRange(v, from, to)) continue;
        seen.add(v);
        picked.push({ v, r });
      }
      picked.sort((a, b) => compareSemver(b.v, a.v));
      if (picked.length) {
        const text = picked.map(({ v, r }) => `${v}\n${r.body ?? ''}`).join('\n');
        const only = picked.length === 1 ? picked[0]?.r.html_url : undefined;
        const url = only ?? RELEASES_URL;
        return { text, url };
      }
    }
  } catch { /* fall through to the CHANGELOG */ }
  const md = await getText(CHANGELOG_RAW, f, 'text/plain', t);
  if (md) {
    const text = changelogBetween(md, from, to);
    if (text.trim()) return { text, url: CHANGELOG_URL };
  }
  return null;
}
