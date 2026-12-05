import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runDelete, runList, runOpen, runShare, parsePackages, pickVersion, ACCOUNT_URL, EDITOR_URL } from './themes';
import { writeCredentials } from '../credentials';
import { startFakeApi, ok, DEV_KEY, type FakeApi } from '../test-utils/fake-api';

let api: FakeApi;
let env: NodeJS.ProcessEnv;
beforeEach(async () => {
  api = await startFakeApi();
  env = { XDG_CONFIG_HOME: mkdtempSync(join(tmpdir(), 'snf-life-')) };
});
afterEach(async () => { await api.close(); });

const login = () => writeCredentials({ apiUrl: api.base, key: DEV_KEY, email: 'dev@example.com', createdAt: new Date().toISOString() }, env);
const THEMES = [
  { slug: 'arcade', createdAt: '2026-11-01T10:00:00Z', versions: [
    { id: 'v2', version: '0.2.0', status: 'in_review', createdAt: '2026-12-01T10:00:00Z', reviewNote: null },
    { id: 'v1', version: '0.1.0', status: 'published', createdAt: '2026-11-01T10:00:00Z', reviewNote: 'Looks good' },
  ] },
  { slug: 'bazaar', createdAt: '2026-11-02T10:00:00Z', versions: [{ id: 'v3', version: '1.0.0', status: 'rejected', createdAt: '2026-11-20T10:00:00Z', reviewNote: 'Fix contrast' }] },
];
const withThemes = () => api.routes.set('GET /developer/themes', ok(THEMES));

describe('sneferu list', () => {
  it('needs a developer key', async () => {
    const r = await runList({}, { env });
    expect(r.ok).toBe(false);
    expect(r.output).toContain('Not logged in');
    expect((await runList({}, { env: { ...env, HEKANA_TOKEN: 'admin-token', HEKANA_API_URL: api.base } })).output).toContain('developer key');
  });

  it('prints a table of versions and the review notes', async () => {
    login(); withThemes();
    const r = await runList({}, { env });
    expect(r.ok).toBe(true);
    expect(r.output).toMatch(/^THEME +VERSION +STATUS +PUSHED +ID/);
    expect(r.output).toMatch(/arcade +0\.2\.0 +in_review +2026-12-01 +v2/);
    expect(r.output).toContain('bazaar@1.0.0: Fix contrast');
    expect(api.seen[0]).toMatchObject({ method: 'GET', url: expect.stringMatching(/\/developer\/themes$/), auth: `Bearer ${DEV_KEY}` });
  });

  it('--json prints the themes', async () => {
    login(); withThemes();
    const j = JSON.parse((await runList({ json: true }, { env })).output);
    expect(j.ok).toBe(true);
    expect(j.themes).toHaveLength(2);
    expect(j.themes[0].versions[0]).toMatchObject({ id: 'v2', status: 'in_review' });
  });

  it('filters by theme, and says when there is none', async () => {
    login(); withThemes();
    expect(JSON.parse((await runList({ slug: 'bazaar', json: true }, { env })).output).themes).toHaveLength(1);
    const miss = await runList({ slug: 'nope' }, { env });
    expect(miss.ok).toBe(false);
    api.routes.set('GET /developer/themes', ok([]));
    expect((await runList({}, { env })).output).toContain('No themes yet');
  });

  it('reports an API error as JSON when asked', async () => {
    login();
    api.routes.set('GET /developer/themes', { status: 401, body: { message: 'bad key' } });
    const r = await runList({ json: true }, { env });
    expect(r.ok).toBe(false);
    expect(JSON.parse(r.output)).toMatchObject({ ok: false });
    expect(JSON.parse(r.output).error).toContain('401');
  });

  it('strips control characters from server text', async () => {
    login();
    api.routes.set('GET /developer/themes', ok([{ slug: 'evil\u001b[2J', createdAt: '', versions: [] }]));
    expect((await runList({}, { env })).output).not.toContain('\u001b');
  });
});

describe('sneferu share', () => {
  const share = (versionId = 'v2') => api.routes.set(`POST /developer/themes/arcade/versions/${versionId}/share`, ok({ url: 'https://hekana.dev/preview/abc123', expiresAt: '2026-12-12T10:00:00Z', shareId: 's1' }));

  it('shares the newest version by default', async () => {
    login(); withThemes(); share();
    const r = await runShare('arcade', {}, { env });
    expect(r.ok).toBe(true);
    expect(r.output).toContain('arcade@0.2.0 preview (read only, expires 2026-12-12)');
    expect(r.output).toContain('https://hekana.dev/preview/abc123');
    expect(api.seen.at(-1)).toMatchObject({ method: 'POST', body: { expiresInDays: 7 } });
  });

  it('takes a version number or id, with --json', async () => {
    login(); withThemes(); share('v1');
    const j = JSON.parse((await runShare('arcade', { version: '0.1.0', json: true }, { env })).output);
    expect(j).toMatchObject({ ok: true, theme: 'arcade', version: '0.1.0', versionId: 'v1', url: 'https://hekana.dev/preview/abc123', shareId: 's1' });
  });

  it('refuses unknown themes and versions, and rejected versions', async () => {
    login(); withThemes();
    expect((await runShare('nope', {}, { env })).output).toContain('no theme "nope"');
    expect((await runShare('arcade', { version: '9.9.9' }, { env })).output).toContain('no version "9.9.9"');
    expect((await runShare('bazaar', {}, { env })).output).toContain('rejected');
  });

  it('says so when the server has no share endpoint yet', async () => {
    login(); withThemes();
    const r = await runShare('arcade', {}, { env });
    expect(r.ok).toBe(false);
    expect(r.output).toContain('share failed');
    expect(r.output).toContain('may not support this yet');
  });

  it('does not trust a link that is not https', async () => {
    login(); withThemes();
    api.routes.set('POST /developer/themes/arcade/versions/v2/share', ok({ url: 'javascript:alert(1)' }));
    expect((await runShare('arcade', {}, { env })).output).toContain('did not return a link');
  });
});

describe('sneferu open', () => {
  it('opens the dev store from whoami', async () => {
    login();
    api.routes.set('GET /developer/whoami', ok({ email: 'a@b.c', devStore: { url: 'https://dev-1.hekana.store' } }));
    const opened: string[] = [];
    const r = await runOpen(undefined, {}, { env, openUrl: (u) => opened.push(u) });
    expect(r.output).toBe('Opening https://dev-1.hekana.store');
    expect(opened).toEqual(['https://dev-1.hekana.store']);
  });

  it('--print and --json do not open the browser', async () => {
    login();
    api.routes.set('GET /developer/whoami', ok({ devStore: { url: 'https://dev-1.hekana.store' } }));
    const opened: string[] = [];
    expect((await runOpen('store', { print: true }, { env, openUrl: (u) => opened.push(u) })).output).toBe('https://dev-1.hekana.store');
    expect(JSON.parse((await runOpen('store', { json: true }, { env, openUrl: (u) => opened.push(u) })).output)).toMatchObject({ target: 'store', url: 'https://dev-1.hekana.store', opened: false });
    expect(opened).toEqual([]);
  });

  it('account needs no login', async () => {
    const opened: string[] = [];
    await runOpen('account', {}, { env, openUrl: (u) => opened.push(u) });
    expect(opened).toEqual([ACCOUNT_URL]);
  });

  it('editor needs no login and opens the dashboard theme editor', async () => {
    const opened: string[] = [];
    const r = await runOpen('editor', {}, { env, openUrl: (u) => opened.push(u) });
    expect(r.ok).toBe(true);
    expect(opened).toEqual([EDITOR_URL]);
    expect(EDITOR_URL).toBe('https://dashboard.hekana.com/design');
    expect((await runOpen('editor', { print: true }, { env, openUrl: (u) => opened.push(u) })).output).toBe(EDITOR_URL);
    expect(opened).toHaveLength(1);
  });

  it('says so when there is no dev store', async () => {
    login();
    api.routes.set('GET /developer/whoami', ok({ email: 'a@b.c', devStore: null }));
    expect((await runOpen('store', {}, { env, openUrl: () => {} })).output).toContain('no dev store');
  });

  it('preview creates a share link and opens it', async () => {
    login(); withThemes();
    api.routes.set('POST /developer/themes/arcade/versions/v2/share', ok({ url: 'https://hekana.dev/preview/abc123' }));
    const opened: string[] = [];
    const r = await runOpen('preview', { slug: 'arcade' }, { env, openUrl: (u) => opened.push(u) });
    expect(r.ok).toBe(true);
    expect(opened).toEqual(['https://hekana.dev/preview/abc123']);
    expect((await runOpen('preview', {}, { env, openUrl: () => {} })).output).toContain('needs a theme');
  });

  it('rejects an unknown target', async () => {
    expect((await runOpen('moon', {}, { env })).output).toContain('unknown target');
  });
});

describe('sneferu delete', () => {
  const del = (versionId = 'v2') => api.routes.set(`DELETE /developer/themes/arcade/versions/${versionId}`, ok({ deleted: true }));

  it('needs --yes outside a terminal', async () => {
    login(); withThemes(); del();
    const r = await runDelete('arcade', '0.2.0', {}, { env, interactive: false });
    expect(r.ok).toBe(false);
    expect(r.output).toContain('pass --yes');
    expect(api.seen.some((s) => s.method === 'DELETE')).toBe(false);
  });

  it('deletes an in_review version with --yes', async () => {
    login(); withThemes(); del();
    const r = await runDelete('arcade', '0.2.0', { yes: true }, { env });
    expect(r.output).toBe('✔ deleted arcade@0.2.0');
    expect(api.seen.at(-1)).toMatchObject({ method: 'DELETE', url: expect.stringMatching(/\/developer\/themes\/arcade\/versions\/v2$/) });
  });

  it('asks in a terminal and cancels on no', async () => {
    login(); withThemes(); del();
    const asked: string[] = [];
    const no = await runDelete('arcade', 'v2', {}, { env, interactive: true, confirm: async (q) => { asked.push(q); return false; } });
    expect(no.output).toContain('Cancelled');
    expect(asked[0]).toContain('arcade@0.2.0');
    expect(api.seen.some((s) => s.method === 'DELETE')).toBe(false);
    const yes = await runDelete('arcade', 'v2', {}, { env, interactive: true, confirm: async () => true });
    expect(yes.output).toContain('deleted');
  });

  it('refuses versions that were reviewed', async () => {
    login(); withThemes();
    const r = await runDelete('arcade', '0.1.0', { yes: true }, { env });
    expect(r.ok).toBe(false);
    expect(r.output).toContain('only a version that is still in_review');
  });

  it('--json reports the result and the error', async () => {
    login(); withThemes(); del();
    expect(JSON.parse((await runDelete('arcade', '0.2.0', { yes: true, json: true }, { env })).output)).toMatchObject({ ok: true, deleted: true, versionId: 'v2' });
    api.routes.delete('DELETE /developer/themes/arcade/versions/v2');
    const bad = await runDelete('arcade', '0.2.0', { yes: true, json: true }, { env });
    expect(bad.ok).toBe(false);
    expect(JSON.parse(bad.output).ok).toBe(false);
  });
});

describe('helpers', () => {
  it('parsePackages reads a bare list, a data list and junk', () => {
    expect(parsePackages(THEMES)).toHaveLength(2);
    expect(parsePackages({ data: THEMES })).toHaveLength(2);
    expect(parsePackages({ data: { themes: THEMES } })).toHaveLength(2);
    expect(parsePackages('x')).toEqual([]);
    expect(parsePackages([null, 3, { slug: 's' }])[0]).toMatchObject({ slug: 's', versions: [] });
  });
  it('pickVersion handles a package with no versions', () => {
    expect(pickVersion([{ slug: 's', createdAt: '', versions: [] }], 's').ok).toBe(false);
  });
});
