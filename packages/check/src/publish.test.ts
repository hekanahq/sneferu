import { cpSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LIGHTHOUSE_BAR, PUBLISH_ERROR_CHECKS, REQUIREMENTS, checkPublishReady, hsl, isPurpleOrPink } from './index';

const theme = join(__dirname, '../../templates-default/theme');
const copy = () => { const d = mkdtempSync(join(tmpdir(), 'snf-pub-')); cpSync(theme, d, { recursive: true }); return d; };

describe('publish-ready requirements', () => {
  it('the bar is performance 60 and accessibility 90', () => {
    expect(LIGHTHOUSE_BAR).toEqual({ performance: 60, accessibility: 90 });
  });
  it('every requirement names real checks, with no duplicates', () => {
    const all = REQUIREMENTS.flatMap((r) => r.checks);
    expect(new Set(all).size).toBe(all.length);
    expect(PUBLISH_ERROR_CHECKS.length).toBe(all.length);
  });
  it('the default theme meets every requirement', () => {
    const r = checkPublishReady(theme);
    expect(r.requirements.filter((x) => !x.ok).map((x) => x.id)).toEqual([]);
    expect(r.ok).toBe(true);
  });
  it('a missing template fails the templates requirement as an error', () => {
    const d = copy();
    try {
      rmSync(join(d, 'templates', 'cart.snf'));
      const r = checkPublishReady(d);
      expect(r.ok).toBe(false);
      const t = r.requirements.find((x) => x.id === 'templates')!;
      expect(t.ok).toBe(false);
      expect(t.findings[0]!.severity).toBe('error');
    } finally { rmSync(d, { recursive: true, force: true }); }
  });
  it('escalates a warning-level check to an error', () => {
    const d = copy();
    try {
      const f = join(d, 'locales', 'ar.json');
      const j = JSON.parse(readFileSync(f, 'utf8')) as Record<string, string>;
      delete j.cart;
      writeFileSync(f, JSON.stringify(j, null, 2));
      const r = checkPublishReady(d);
      expect(r.requirements.find((x) => x.id === 'locales')!.ok).toBe(false);
    } finally { rmSync(d, { recursive: true, force: true }); }
  });
  it('a purple token fails the palette requirement', () => {
    const d = copy();
    try {
      const f = join(d, 'theme.json');
      const j = JSON.parse(readFileSync(f, 'utf8')) as { tokens: { colors: Record<string, string> } };
      j.tokens.colors.accent = '#8b5cf6';
      writeFileSync(f, JSON.stringify(j, null, 2));
      const p = checkPublishReady(d).requirements.find((x) => x.id === 'palette')!;
      expect(p.ok).toBe(false);
      expect(p.findings[0]!.message).toContain('#8b5cf6');
    } finally { rmSync(d, { recursive: true, force: true }); }
  });
});

describe('purple and pink detection', () => {
  it.each(['#8b5cf6', '#a855f7', '#e879f9', '#ec4899', '#f472b6', '#c4b5fd', '#9333ea'])('%s is flagged', (c) => expect(isPurpleOrPink(c)).toBe(true));
  it.each(['#000000', '#ffffff', '#808080', '#16a34a', '#2563eb', '#dc2626', '#f59e0b', '#0f766e', '#f8f7fb'])('%s is allowed', (c) => expect(isPurpleOrPink(c)).toBe(false));
  it('reads short hex and ignores other values', () => {
    expect(hsl('#f0f')?.h).toBe(300);
    expect(hsl('red')).toBeUndefined();
  });
});
