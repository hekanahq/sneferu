/**
 * Video addresses a theme may embed. Only the provider's id is kept: the embed address is always
 * rebuilt from it (YouTube through its no-cookie host, Vimeo with do-not-track), so nothing else
 * from the input reaches the page.
 */
export type VideoSource =
  | { provider: 'youtube'; id: string; embed: string }
  | { provider: 'vimeo'; id: string; embed: string }
  | { provider: 'file'; url: string; type: string };

/** Hosts a storefront CSP needs in `frame-src` for `hk-video` and `hk-map`. */
export const MEDIA_EMBED_HOSTS = ['www.youtube-nocookie.com', 'player.vimeo.com', 'www.openstreetmap.org'] as const;

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);
const VIMEO_HOSTS = new Set(['vimeo.com', 'www.vimeo.com', 'player.vimeo.com']);
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID = /^[0-9]{1,12}$/;
const VIMEO_HASH = /^[0-9a-f]{6,20}$/;
const FILE_TYPES: Record<string, string> = { mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', ogg: 'video/ogg', ogv: 'video/ogg' };
/** Whitespace, quotes, angle brackets, backslashes and control characters never appear in an address we accept. */
const UNSAFE = /[\s"'<>\\`\u0000-\u001F\u007F]/;
const PARTS = /^(?:(https?):)?\/\/([^/?#]+)(\/[^?#]*)?(\?[^#]*)?(#.*)?$/i;

const param = (query: string | undefined, name: string): string | undefined => {
  if (!query) return undefined;
  for (const pair of query.slice(1).split('&')) {
    const eq = pair.indexOf('=');
    if (eq > 0 && pair.slice(0, eq) === name) return pair.slice(eq + 1);
  }
  return undefined;
};

function youtube(path: string, query: string | undefined): string | null {
  const segs = path.split('/').filter((s) => s !== '');
  let id: string | undefined;
  if (segs.length === 1 && segs[0] === 'watch') id = param(query, 'v');
  else if (segs.length === 2 && ['embed', 'shorts', 'live', 'v'].includes(segs[0]!)) id = segs[1];
  return id !== undefined && YOUTUBE_ID.test(id) ? id : null;
}

function vimeo(host: string, path: string, query: string | undefined): { id: string; hash?: string } | null {
  const segs = path.split('/').filter((s) => s !== '');
  let id: string | undefined;
  let hash: string | undefined;
  if (host === 'player.vimeo.com') {
    if (segs.length === 2 && segs[0] === 'video') id = segs[1];
    hash = param(query, 'h');
  } else if (segs.length >= 1 && VIMEO_ID.test(segs[0]!)) {
    if (segs.length > 2) return null;
    id = segs[0];
    hash = segs[1];
  } else if (segs.length === 3 && segs[0] === 'channels') id = segs[2];
  else if (segs.length === 4 && segs[0] === 'groups' && segs[2] === 'videos') id = segs[3];
  else if (segs.length === 2 && segs[0] === 'video') id = segs[1];
  if (id === undefined || !VIMEO_ID.test(id) || /^0+$/.test(id)) return null;
  if (hash !== undefined && !VIMEO_HASH.test(hash)) return null;
  return hash === undefined ? { id } : { id, hash };
}

function file(raw: string): VideoSource | null {
  const m = /^(https:\/\/[^/?#@]+)?(\/[^?#]*)(\?[^#]*)?(#.*)?$/i.exec(raw);
  if (!m) return null;
  if (m[1] === undefined && raw.startsWith('//')) return null;
  if (m[1] !== undefined && !/^https:\/\/[a-z0-9.-]+(?::[0-9]{1,5})?$/i.test(m[1])) return null;
  const ext = /\.([a-z0-9]{2,4})$/i.exec(m[2]!)?.[1]?.toLowerCase();
  const type = ext === undefined ? undefined : FILE_TYPES[ext];
  return type === undefined ? null : { provider: 'file', url: raw, type };
}

/**
 * Reads a video address: a YouTube link (`watch?v=`, `youtu.be/`, `shorts/`, `live/`, `embed/`), a
 * Vimeo link (`vimeo.com/<id>`, an unlisted `vimeo.com/<id>/<hash>`, `player.vimeo.com/video/<id>`),
 * or a video file (`https:` or a site path ending in .mp4, .m4v, .webm, .ogg or .ogv). Anything else,
 * including a lookalike host or a different scheme, is `null`.
 */
export function parseVideoUrl(input: unknown): VideoSource | null {
  if (typeof input !== 'string') return null;
  const raw = input.trim();
  if (raw === '' || raw.length > 2048 || UNSAFE.test(raw)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : /^(?:www\.|m\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be|vimeo\.com|player\.vimeo\.com)\//i.test(raw) ? `https://${raw}` : raw;
  const m = PARTS.exec(withScheme);
  if (m && m[1] !== undefined) {
    const host = m[2]!.toLowerCase();
    const path = m[3] ?? '';
    if (host === 'youtu.be') {
      const id = path.slice(1);
      return YOUTUBE_ID.test(id) ? { provider: 'youtube', id, embed: `https://www.youtube-nocookie.com/embed/${id}` } : null;
    }
    if (YOUTUBE_HOSTS.has(host)) {
      const id = youtube(path, m[4]);
      return id ? { provider: 'youtube', id, embed: `https://www.youtube-nocookie.com/embed/${id}` } : null;
    }
    if (VIMEO_HOSTS.has(host)) {
      const v = vimeo(host, path, m[4]);
      return v ? { provider: 'vimeo', id: v.id, embed: `https://player.vimeo.com/video/${v.id}?dnt=1${v.hash ? `&h=${v.hash}` : ''}` } : null;
    }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^https:/i.test(raw)) return null;
  return file(raw);
}
