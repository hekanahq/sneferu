// A fetch stand-in for the npm registry and the GitHub API: routes by URL, records every call.

export interface FakeNet { fetch: typeof fetch; calls: string[] }

export interface FakeNetOptions {
  /** package name -> dist-tags and versions */
  packages?: Record<string, { tags: Record<string, string>; versions: string[] }>;
  registry?: string;
  releases?: { tag_name: string; body: string; html_url?: string }[] | null;
  changelog?: string | null;
  /** reject every request, as when offline */
  offline?: boolean;
  /** never answer until aborted */
  hang?: boolean;
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export function fakeNet(o: FakeNetOptions = {}): FakeNet {
  const registry = o.registry ?? 'https://registry.npmjs.org';
  const calls: string[] = [];
  const f = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    calls.push(url);
    if (o.offline) throw new TypeError('fetch failed');
    if (o.hang) {
      return new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      });
    }
    if (url.startsWith(`${registry}/`)) {
      const name = decodeURIComponent(url.slice(registry.length + 1));
      const p = o.packages?.[name];
      if (!p) return json({ error: 'Not found' }, 404);
      return json({ name, 'dist-tags': p.tags, versions: Object.fromEntries(p.versions.map((v) => [v, {}])) });
    }
    if (url.startsWith('https://api.github.com/repos/hekanahq/sneferu/releases')) {
      return o.releases ? json(o.releases) : json({ message: 'Not Found' }, 404);
    }
    if (url.startsWith('https://raw.githubusercontent.com/hekanahq/sneferu/')) {
      return o.changelog != null ? new Response(o.changelog) : new Response('nope', { status: 404 });
    }
    return json({}, 404);
  }) as typeof fetch;
  return { fetch: f, calls };
}

export const ALL_PACKAGES = ['@hekana/sneferu', 'sneferu', 'create-sneferu'];

/** Every Sneferu package published at the same versions. */
export function lockstep(latest: string, versions: string[], extraTags: Record<string, string> = {}): NonNullable<FakeNetOptions['packages']> {
  return Object.fromEntries(ALL_PACKAGES.map((n) => [n, { tags: { latest, ...extraTags }, versions }]));
}
