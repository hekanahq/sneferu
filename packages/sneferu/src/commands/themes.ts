import { createInterface } from 'node:readline/promises';
import { callApi, describeError, isDevKey, isObj, normalizeApiUrl, redact, sanitize, type ApiCall } from '../api';
import { resolveAuth } from '../credentials';
import { openInBrowser } from './login';
import type { CommandResult } from './login';

export interface LifecycleDeps {
  fetchImpl?: typeof fetch;
  env?: NodeJS.ProcessEnv;
  /** Opens a URL in the browser (tests pass a stub). */
  openUrl?: (url: string) => void;
  /** Asks a yes/no question; the default reads the terminal. */
  confirm?: (question: string) => Promise<boolean>;
  /** Whether stdin and stdout are a terminal. */
  interactive?: boolean;
}

export const ACCOUNT_URL = 'https://hekana.dev/account/themes';
export const SHARE_DAYS = 7;

interface Session { token: string; api: string }
type Opened = { ok: true; s: Session } | { ok: false; output: string };

function session(d: LifecycleDeps): Opened {
  const auth = resolveAuth(d.env ?? process.env);
  if (auth.error) return { ok: false, output: redact(auth.error) };
  if (!auth.token) return { ok: false, output: '✖ Not logged in. Run sneferu login' };
  if (!isDevKey(auth.token)) return { ok: false, output: '✖ This command needs a developer key: run sneferu login (an admin HEKANA_TOKEN cannot be used here)' };
  const norm = normalizeApiUrl(auth.apiUrl);
  if (norm.error !== undefined) return { ok: false, output: norm.error };
  return { ok: true, s: { token: auth.token, api: norm.api } };
}

const fail = (output: string, json?: boolean): CommandResult => ({ ok: false, output: json ? JSON.stringify({ ok: false, error: redact(output.replace(/^✖ /, '')) }) : redact(output) });
const done = (value: unknown, text: string, json?: boolean): CommandResult => ({ ok: true, output: redact(json ? JSON.stringify({ ok: true, ...(value as object) }, null, 2) : text) });

function problem(r: ApiCall, what: string): string | undefined {
  if (!r.reached) return `✖ ${r.error}`;
  if (r.ok) return undefined;
  const hint = r.status === 401 ? '\nThe key was not accepted. Run sneferu login' : r.status === 404 ? '\n(the server may not support this yet: update Hekana, or check the slug and version)' : '';
  return `✖ ${what} failed ${describeError(r)}${hint}`;
}

export interface ThemeVersion { id: string; version: string; status: string; createdAt: string; reviewNote: string | null }
export interface ThemePackage { slug: string; createdAt: string; versions: ThemeVersion[] }

/** GET /developer/themes: the developer's packages with their versions, newest first. */
export function parsePackages(json: unknown): ThemePackage[] {
  const list = Array.isArray(json) ? json : isObj(json) && Array.isArray(json.data) ? json.data : isObj(json) && isObj(json.data) && Array.isArray(json.data.themes) ? json.data.themes : [];
  return list.filter(isObj).map((p) => ({
    slug: sanitize(p.slug),
    createdAt: sanitize(p.createdAt),
    versions: (Array.isArray(p.versions) ? p.versions : []).filter(isObj).map((v) => ({
      id: sanitize(v.id),
      version: sanitize(v.version),
      status: sanitize(v.status),
      createdAt: sanitize(v.createdAt),
      reviewNote: typeof v.reviewNote === 'string' && v.reviewNote ? sanitize(v.reviewNote) : null,
    })),
  }));
}

async function fetchPackages(s: Session, d: LifecycleDeps): Promise<{ ok: true; packages: ThemePackage[] } | { ok: false; output: string }> {
  const r = await callApi(d.fetchImpl, s.api, '/developer/themes', { method: 'GET', token: s.token });
  const p = problem(r, 'list');
  if (p) return { ok: false, output: p };
  return { ok: true, packages: parsePackages((r as { json: unknown }).json) };
}

/** Pick a version of a package: by version string, by id, or the newest when none is named. */
export function pickVersion(pkgs: ThemePackage[], slug: string, which?: string): { ok: true; slug: string; version: ThemeVersion } | { ok: false; output: string } {
  const pkg = pkgs.find((p) => p.slug === slug);
  if (!pkg) return { ok: false, output: `✖ no theme "${sanitize(slug)}" on your account (run sneferu list)` };
  if (pkg.versions.length === 0) return { ok: false, output: `✖ ${pkg.slug} has no versions yet (run sneferu push)` };
  const v = which === undefined ? pkg.versions[0]! : pkg.versions.find((x) => x.version === which || x.id === which);
  if (!v) return { ok: false, output: `✖ ${pkg.slug} has no version "${sanitize(which)}" (versions: ${pkg.versions.map((x) => x.version).join(', ')})` };
  return { ok: true, slug: pkg.slug, version: v };
}

const pad = (s: string, n: number) => (s.length >= n ? s : s + ' '.repeat(n - s.length));

// ---------- list ----------

export async function runList(o: { slug?: string; json?: boolean } = {}, d: LifecycleDeps = {}): Promise<CommandResult> {
  const a = session(d);
  if (!a.ok) return fail(a.output, o.json);
  const r = await fetchPackages(a.s, d);
  if (!r.ok) return fail(r.output, o.json);
  const packages = o.slug ? r.packages.filter((p) => p.slug === o.slug) : r.packages;
  if (o.slug && packages.length === 0) return fail(`✖ no theme "${sanitize(o.slug)}" on your account`, o.json);
  if (packages.length === 0) return done({ themes: [] }, 'No themes yet. Push one with: sneferu push --package <slug>', o.json);
  const rows: string[][] = [['THEME', 'VERSION', 'STATUS', 'PUSHED', 'ID']];
  for (const p of packages) for (const v of p.versions) rows.push([p.slug, v.version, v.status, v.createdAt.slice(0, 10), v.id]);
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map((row) => row[i]!.length)));
  const text = rows.map((row) => row.map((c, i) => (i === row.length - 1 ? c : pad(c, widths[i]!))).join('  ')).join('\n');
  const notes = packages.flatMap((p) => p.versions.filter((v) => v.reviewNote).map((v) => `${p.slug}@${v.version}: ${v.reviewNote}`));
  return done({ themes: packages }, notes.length ? `${text}\n\nReview notes:\n${notes.join('\n')}` : text, o.json);
}

// ---------- share ----------

export interface ShareLink { url: string; expiresAt: string | null; id: string | null }

/** POST /developer/themes/:slug/versions/:versionId/share (not in the Hekana API yet, see the docs). */
export async function createShare(s: Session, slug: string, versionId: string, d: LifecycleDeps): Promise<{ ok: true; link: ShareLink } | { ok: false; output: string }> {
  const r = await callApi(d.fetchImpl, s.api, `/developer/themes/${encodeURIComponent(slug)}/versions/${encodeURIComponent(versionId)}/share`, { method: 'POST', token: s.token, body: { expiresInDays: SHARE_DAYS } });
  const p = problem(r, 'share');
  if (p) return { ok: false, output: p };
  const data = (r as { data: Record<string, unknown> }).data;
  const url = typeof data.url === 'string' ? data.url : '';
  if (!/^https:\/\/[^\s]+$/.test(url)) return { ok: false, output: '✖ share failed: the server did not return a link' };
  return { ok: true, link: { url, expiresAt: typeof data.expiresAt === 'string' ? sanitize(data.expiresAt) : null, id: typeof data.shareId === 'string' ? sanitize(data.shareId) : null } };
}

export async function runShare(slug: string, o: { version?: string; json?: boolean } = {}, d: LifecycleDeps = {}): Promise<CommandResult> {
  const a = session(d);
  if (!a.ok) return fail(a.output, o.json);
  const all = await fetchPackages(a.s, d);
  if (!all.ok) return fail(all.output, o.json);
  const pick = pickVersion(all.packages, slug, o.version);
  if (!pick.ok) return fail(pick.output, o.json);
  if (pick.version.status === 'rejected') return fail(`✖ ${pick.slug}@${pick.version.version} was rejected and cannot be shared`, o.json);
  const made = await createShare(a.s, pick.slug, pick.version.id, d);
  if (!made.ok) return fail(made.output, o.json);
  const { link } = made;
  return done(
    { theme: pick.slug, version: pick.version.version, versionId: pick.version.id, url: link.url, expiresAt: link.expiresAt, shareId: link.id },
    `✔ ${pick.slug}@${pick.version.version} preview (read only${link.expiresAt ? `, expires ${link.expiresAt.slice(0, 10)}` : `, expires in ${SHARE_DAYS} days`}):\n${link.url}`,
    o.json,
  );
}

// ---------- open ----------

/** The Hekana dashboard's theme editor (apps/dashboard route /design). */
export const EDITOR_URL = 'https://dashboard.hekana.com/design';

export type OpenTarget = 'store' | 'account' | 'preview' | 'editor';

export async function runOpen(target: string | undefined, o: { slug?: string; version?: string; json?: boolean; print?: boolean } = {}, d: LifecycleDeps = {}): Promise<CommandResult> {
  const t = (target ?? 'store') as OpenTarget;
  if (!['store', 'account', 'preview', 'editor'].includes(t)) return fail(`✖ unknown target "${sanitize(target)}": use store, account, editor or preview <theme>`, o.json);
  let url: string;
  if (t === 'account') url = ACCOUNT_URL;
  else if (t === 'editor') url = EDITOR_URL;
  else {
    const a = session(d);
    if (!a.ok) return fail(a.output, o.json);
    if (t === 'store') {
      const r = await callApi(d.fetchImpl, a.s.api, '/developer/whoami', { method: 'GET', token: a.s.token });
      const p = problem(r, 'open');
      if (p) return fail(p, o.json);
      const data = (r as { data: Record<string, unknown> }).data;
      const store = isObj(data.devStore) && typeof data.devStore.url === 'string' ? data.devStore.url : '';
      if (!/^https:\/\/[^\s]+$/.test(store)) return fail('✖ you have no dev store yet: turn on developer access at ' + ACCOUNT_URL, o.json);
      url = store;
    } else {
      if (!o.slug) return fail('✖ open preview needs a theme: sneferu open preview <theme> [version]', o.json);
      const all = await fetchPackages(a.s, d);
      if (!all.ok) return fail(all.output, o.json);
      const pick = pickVersion(all.packages, o.slug, o.version);
      if (!pick.ok) return fail(pick.output, o.json);
      const made = await createShare(a.s, pick.slug, pick.version.id, d);
      if (!made.ok) return fail(made.output, o.json);
      url = made.link.url;
    }
  }
  const wantOpen = !o.print && !o.json;
  if (wantOpen) (d.openUrl ?? openInBrowser)(url);
  return done({ target: t, url, opened: wantOpen }, wantOpen ? `Opening ${url}` : url, o.json);
}

// ---------- delete ----------

async function defaultConfirm(question: string): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return /^y(es)?$/i.test((await rl.question(question)).trim());
  } finally {
    rl.close();
  }
}

/** DELETE /developer/themes/:slug/versions/:versionId, for a version nobody has reviewed yet (not in the Hekana API yet). */
export async function runDelete(slug: string, version: string, o: { yes?: boolean; json?: boolean } = {}, d: LifecycleDeps = {}): Promise<CommandResult> {
  const a = session(d);
  if (!a.ok) return fail(a.output, o.json);
  const all = await fetchPackages(a.s, d);
  if (!all.ok) return fail(all.output, o.json);
  const pick = pickVersion(all.packages, slug, version);
  if (!pick.ok) return fail(pick.output, o.json);
  if (pick.version.status !== 'in_review') return fail(`✖ ${pick.slug}@${pick.version.version} is ${pick.version.status}: only a version that is still in_review can be deleted`, o.json);
  if (!o.yes) {
    const interactive = d.interactive ?? (process.stdin.isTTY === true && process.stdout.isTTY === true);
    if (!interactive || o.json) return fail('✖ Not an interactive shell: pass --yes to delete without a prompt.', o.json);
    if (!(await (d.confirm ?? defaultConfirm)(`Delete ${pick.slug}@${pick.version.version}? This cannot be undone. [y/N] `))) return { ok: true, output: 'Cancelled. Nothing was deleted.' };
  }
  const r = await callApi(d.fetchImpl, a.s.api, `/developer/themes/${encodeURIComponent(pick.slug)}/versions/${encodeURIComponent(pick.version.id)}`, { method: 'DELETE', token: a.s.token });
  const p = problem(r, 'delete');
  if (p) return fail(p, o.json);
  return done({ theme: pick.slug, version: pick.version.version, versionId: pick.version.id, deleted: true }, `✔ deleted ${pick.slug}@${pick.version.version}`, o.json);
}
