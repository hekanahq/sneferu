import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fakeNet } from '../test-utils/fake-registry';
import { fetchPackument, NetworkError, parseNpmrc, RegistryError, resolveRegistry } from './registry';

const dirWith = (npmrc?: string) => {
  const dir = mkdtempSync(join(tmpdir(), 'snf-reg-'));
  if (npmrc !== undefined) writeFileSync(join(dir, '.npmrc'), npmrc);
  return dir;
};
const homeWith = (npmrc: string) => {
  const home = mkdtempSync(join(tmpdir(), 'snf-home-'));
  writeFileSync(join(home, '.npmrc'), npmrc);
  return home;
};

describe('registry resolution', () => {
  it('defaults to registry.npmjs.org', () => {
    expect(resolveRegistry('@hekana/sneferu', { cwd: dirWith(), env: {}, home: homeWith('') }).registry).toBe('https://registry.npmjs.org');
  });

  it('reads the user .npmrc, and a project .npmrc wins over it', () => {
    const home = homeWith('registry=https://user.example/npm/\n');
    expect(resolveRegistry('sneferu', { cwd: dirWith(), env: {}, home }).registry).toBe('https://user.example/npm');
    expect(resolveRegistry('sneferu', { cwd: dirWith('registry=https://proj.example\n'), env: {}, home }).registry).toBe('https://proj.example');
  });

  it('uses a scoped registry only for that scope', () => {
    const cwd = dirWith('@hekana:registry=https://scoped.example\nregistry=https://other.example\n');
    expect(resolveRegistry('@hekana/sneferu', { cwd, env: {}, home: homeWith('') }).registry).toBe('https://scoped.example');
    expect(resolveRegistry('create-sneferu', { cwd, env: {}, home: homeWith('') }).registry).toBe('https://other.example');
  });

  it('expands ${VAR} and finds the auth token for the registry', () => {
    const cwd = dirWith('registry=https://npm.example/private/\n//npm.example/private/:_authToken=${NPM_TOK}\n# comment\n');
    const cfg = resolveRegistry('sneferu', { cwd, env: { NPM_TOK: 's3cret' }, home: homeWith('') });
    expect(cfg).toEqual({ registry: 'https://npm.example/private', token: 's3cret' });
  });

  it('parses comments, quotes and blank lines', () => {
    expect(parseNpmrc('; a\n# b\n\nkey = "v w"\nbare\n')).toEqual({ key: 'v w' });
  });
});

describe('fetchPackument', () => {
  const cfg = { registry: 'https://registry.npmjs.org' };

  it('returns dist-tags and versions, encoding the scope slash', async () => {
    const net = fakeNet({ packages: { '@hekana/sneferu': { tags: { latest: '0.13.0' }, versions: ['0.12.0', '0.13.0'] } } });
    const p = await fetchPackument('@hekana/sneferu', cfg, { fetch: net.fetch });
    expect(p).toEqual({ name: '@hekana/sneferu', distTags: { latest: '0.13.0' }, versions: ['0.12.0', '0.13.0'] });
    expect(net.calls[0]).toBe('https://registry.npmjs.org/@hekana%2fsneferu');
  });

  it('sends the bearer token when there is one', async () => {
    let auth: string | null = null;
    const f = (async (_u: unknown, init?: RequestInit) => { auth = new Headers(init?.headers).get('authorization'); return new Response(JSON.stringify({ 'dist-tags': {} })); }) as typeof fetch;
    await fetchPackument('x', { registry: 'https://r.example', token: 'tok' }, { fetch: f });
    expect(auth).toBe('Bearer tok');
  });

  it('tells a missing package from an unreachable registry', async () => {
    await expect(fetchPackument('nope', cfg, { fetch: fakeNet({ packages: {} }).fetch })).rejects.toBeInstanceOf(RegistryError);
    await expect(fetchPackument('x', cfg, { fetch: fakeNet({ offline: true }).fetch })).rejects.toBeInstanceOf(NetworkError);
    await expect(fetchPackument('x', cfg, { fetch: fakeNet({ hang: true }).fetch, timeoutMs: 20 })).rejects.toThrow(/timed out/);
  });
});
