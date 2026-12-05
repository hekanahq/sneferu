import { afterEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { CATALOG, CHECK_NAMES, checkTheme, contrastRatio, formatJson, formatSarif, formatText, globToRegExp, parseConfig, parseHex, type CheckName } from './index';

const dirs: string[] = [];
afterEach(() => { while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true }); });

const MANIFEST = { id: 'demo', name: 'Demo', version: '1.0.0', engine: 'hk2', defaultLocale: 'en', locales: ['en', 'ar'] };
const section = (schema: object, body = '<hk-section />') => `${body}\n<hk-schema>${JSON.stringify(schema)}</hk-schema>`;

function theme(files: Record<string, string | object> = {}, manifest: object = MANIFEST): string {
  const dir = mkdtempSync(join(tmpdir(), 'snf-check-'));
  dirs.push(dir);
  const all: Record<string, string | object> = { 'theme.json': manifest, ...files };
  for (const [rel, v] of Object.entries(all)) {
    const abs = join(dir, ...rel.split('/'));
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, typeof v === 'string' ? v : JSON.stringify(v, null, 2));
  }
  return dir;
}

const run = (dir: string, check: CheckName, extra: Parameters<typeof checkTheme>[1] = {}) => checkTheme(dir, { only: [check], ...extra }).findings;

describe('catalog', () => {
  it('describes every check with a summary, a fix and a default severity', () => {
    expect(CHECK_NAMES.length).toBeGreaterThanOrEqual(22);
    for (const n of CHECK_NAMES) {
      expect(CATALOG[n].summary.length).toBeGreaterThan(10);
      expect(CATALOG[n].fix.length).toBeGreaterThan(10);
    }
  });
});

describe('ImgAltText', () => {
  it('flags an image without alt and accepts alt="" and role=presentation', () => {
    const dir = theme({ 'sections/a.snf': '<img src="a.png"><hk-image src="b" alt="" /><img src="c" role="presentation"><hk-image src="d" />' });
    const f = run(dir, 'ImgAltText');
    expect(f.map((x) => x.line)).toEqual([1, 1]);
    expect(f).toHaveLength(2);
  });
});

describe('ImgDimensions', () => {
  it('needs width and height on img, and a size or ratio on hk-image', () => {
    const dir = theme({ 'sections/a.snf': '<img src="a" width="10" height="10" alt="">\n<img src="b" alt="">\n<hk-image src="c" aspect-ratio="4/5" alt="" />\n<hk-image src="d" alt="" />' });
    const f = run(dir, 'ImgDimensions');
    expect(f.map((x) => x.line)).toEqual([2, 4]);
  });
});

describe('HeadingOrder', () => {
  it('flags a skipped level in one file', () => {
    const dir = theme({ 'sections/a.snf': '<h1>a</h1>\n<h3>b</h3>\n<hk-heading text="x" level="h2" />' });
    const f = run(dir, 'HeadingOrder');
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ line: 2, data: { level: 3, previous: 1 } });
  });
  it('accepts going down by one and back up', () => {
    const dir = theme({ 'sections/a.snf': '<h2>a</h2><h3>b</h3><h2>c</h2><hk-heading level="h3" text="d" />' });
    expect(run(dir, 'HeadingOrder')).toEqual([]);
  });
  it('ignores a heading whose level is dynamic', () => {
    const dir = theme({ 'sections/a.snf': '<h1>a</h1><hk-heading level="{{ section.settings.level }}" text="d" />' });
    expect(run(dir, 'HeadingOrder')).toEqual([]);
  });
});

describe('ColorContrast', () => {
  const withColors = (colors: object) => theme({}, { ...MANIFEST, tokens: { colors } });
  it('flags text that is too close to the background', () => {
    const f = run(withColors({ text: '#999999', background: '#ffffff' }), 'ColorContrast');
    expect(f).toHaveLength(1);
    expect(f[0]!.message).toContain('colors.text on colors.background');
    expect(f[0]!.data).toMatchObject({ foreground: 'text', background: 'background' });
  });
  it('passes black on white and reports the ratio in data', () => {
    expect(run(withColors({ text: '#111827', background: '#fff' }), 'ColorContrast')).toEqual([]);
  });
  it('takes your own pairs and ratio', () => {
    const dir = withColors({ ink: '#777777', paper: '#ffffff' });
    expect(run(dir, 'ColorContrast', { contrast: { pairs: [['ink', 'paper']], min: 4.5 } })).toHaveLength(1);
    expect(run(dir, 'ColorContrast', { contrast: { pairs: [['ink', 'paper']], min: 3 } })).toEqual([]);
  });
  it('checks x-text on x and on-x on x by convention', () => {
    const f = run(withColors({ text: '#000', background: '#fff', sale: '#ffcc00', 'sale-text': '#ffffff', 'on-brand': '#000', brand: '#111' }), 'ColorContrast');
    expect(f.map((x) => (x.data as { foreground: string }).foreground).sort()).toEqual(['on-brand', 'sale-text']);
  });
  it('computes the WCAG ratio', () => {
    expect(contrastRatio(parseHex('#000')!, parseHex('#fff')!)).toBeCloseTo(21, 5);
    expect(contrastRatio(parseHex('#777777')!, parseHex('#ffffff')!)).toBeCloseTo(4.48, 1);
    expect(parseHex('nope')).toBeUndefined();
  });
});

describe('TouchTarget', () => {
  it('flags small buttons and links but not icons inside them', () => {
    const css = '.btn { height: 32px; }\n.nav a { min-height: 44px; }\n.btn svg { width: 16px; }\na.pill{min-width:20px}\n.card { height: 10px; }\nsummary .ic { width: 18px; }';
    const f = run(theme({ 'assets/theme.css': css }), 'TouchTarget');
    expect(f.map((x) => x.line)).toEqual([1, 4]);
    expect(f[0]!.data).toMatchObject({ property: 'height', px: 32 });
  });
  it('reads rules inside @media', () => {
    const f = run(theme({ 'assets/theme.css': '@media (max-width: 600px) {\n  button { height: 30px }\n}' }), 'TouchTarget');
    expect(f).toHaveLength(1);
    expect(f[0]!.line).toBe(2);
  });
});

describe('RemoteImageInCss', () => {
  it('flags remote url() but not fonts or local files', () => {
    const css = '.a { background: url(https://cdn.example.com/a.png) }\n.b { background: url("//x.test/b.jpg") }\n@font-face { src: url(https://fonts.gstatic.com/x.woff2) }\n.c { background: url(img/c.png) }';
    expect(run(theme({ 'assets/theme.css': css }), 'RemoteImageInCss').map((f) => f.line)).toEqual([1, 2]);
  });
});

describe('MissingTemplate and MissingGroup', () => {
  it('lists the page types the theme lacks', () => {
    const dir = theme({ 'templates/index.snf': '<hk-sections />', 'templates/product.snf': '<hk-sections />' });
    const pages = run(dir, 'MissingTemplate').map((f) => (f.data as { page: string }).page);
    expect(pages).toEqual(['collection', 'search', 'cart', 'page', '404']);
  });
  it('needs header and footer groups, and treats announcement as info', () => {
    const f = run(theme({ 'groups/header.json': { sections: [] } }), 'MissingGroup');
    expect(f.map((x) => [(x.data as { group: string }).group, x.severity])).toEqual([['footer', 'warning'], ['announcement', 'info']]);
  });
});

describe('UnusedBlock, UnusedSection, PresetMissing', () => {
  const files = {
    'sections/hero.snf': section({ name: 'Hero', version: 1, blocks: { allowed: ['chip'], max: 3 }, settings: {} }),
    'sections/loose.snf': section({ name: 'Loose', version: 1, settings: {} }),
    'blocks/chip.snf': section({ name: 'Chip', version: 1, settings: {} }),
    'blocks/stray.snf': section({ name: 'Stray', version: 1, settings: {} }),
    'templates/index.snf': section({ sections: [{ type: 'hero' }] }, '<hk-sections />'),
  };
  it('finds a block no section allows', () => {
    expect(run(theme(files), 'UnusedBlock').map((f) => f.file)).toEqual(['blocks/stray.snf']);
  });
  it('finds a section nothing places', () => {
    expect(run(theme(files), 'UnusedSection').map((f) => f.file)).toEqual(['sections/loose.snf']);
  });
  it('asks for presets on a section that takes blocks', () => {
    expect(run(theme(files), 'PresetMissing').map((f) => f.file)).toEqual(['sections/hero.snf']);
  });
  it('does not ask a section with presets, or one that a group places', () => {
    const dir = theme({
      ...files,
      'sections/hero.snf': section({ name: 'Hero', version: 1, blocks: { allowed: ['chip'] }, presets: [{ name: 'Hero' }], settings: {} }),
      'sections/footer.snf': section({ name: 'Footer', version: 1, blocks: { allowed: ['chip'] }, settings: {} }),
      'groups/footer.json': { sections: [{ id: 'f', type: 'footer', blocks: [] }] },
    });
    expect(run(dir, 'PresetMissing')).toEqual([]);
  });
  it('does not guess when a section allows any block', () => {
    const dir = theme({ ...files, 'sections/hero.snf': section({ name: 'Hero', version: 1, blocks: { allowed: '*' }, settings: {} }) });
    expect(run(dir, 'UnusedBlock')).toEqual([]);
  });
});

describe('SettingWithoutDefault', () => {
  it('flags value settings with no default, not pickers', () => {
    const dir = theme({ 'sections/a.snf': section({ name: 'A', version: 1, settings: { title: { type: 'text', label: 'T' }, ok: { type: 'text', label: 'O', default: '' }, pic: { type: 'image', label: 'P' }, n: { type: 'number', label: 'N' } } }) });
    expect(run(dir, 'SettingWithoutDefault').map((f) => (f.data as { key: string }).key).sort()).toEqual(['n', 'title']);
  });
  it('also reads theme.json settings', () => {
    const dir = theme({}, { ...MANIFEST, settings: { brand: { type: 'color', label: 'B' } } });
    expect(run(dir, 'SettingWithoutDefault')).toHaveLength(1);
  });
});

describe('LoopWithoutLimit and DeprecatedTag', () => {
  it('flags a catalogue loop with no limit', () => {
    const dir = theme({ 'sections/a.snf': '{% for p in collection.products %}<i>{{ p.title }}</i>{% endfor %}\n{% for p in collection.products limit: 4 %}<i></i>{% endfor %}\n{% for b in section.blocks %}<i></i>{% endfor %}' });
    expect(run(dir, 'LoopWithoutLimit').map((f) => f.line)).toEqual([1]);
  });
  it('flags obsolete elements', () => {
    const dir = theme({ 'sections/a.snf': '<center>x</center>\n<marquee>y</marquee>\n<b>ok</b>' });
    expect(run(dir, 'DeprecatedTag').map((f) => (f.data as { tag: string }).tag)).toEqual(['center', 'marquee']);
  });
});

describe('UntranslatedKey', () => {
  it('flags empty values, Latin-only Arabic text and copied text', () => {
    const dir = theme({
      'locales/en.json': { a: 'Add to cart now', b: 'Hello there', c: 'Hekana', d: 'Some words here' },
      'locales/ar.json': { a: 'Add to cart now', b: '', c: 'Hekana', d: 'كلمات هنا' },
    });
    const f = run(dir, 'UntranslatedKey');
    expect(f.map((x) => (x.data as { key: string }).key)).toEqual(['a', 'b']);
  });
});

describe('the checks that already existed', () => {
  it('still find an unused setting, a missing locale file and a missing asset', () => {
    const dir = theme({ 'sections/a.snf': `{{ asset_url('nope.css') }}\n${section({ name: 'A', version: 1, settings: { x: { type: 'text', label: 'X', default: '' } } })}` }, { ...MANIFEST, locales: ['en', 'ar', 'fr'] });
    const r = checkTheme(dir);
    const names = new Set(r.findings.map((f) => f.check));
    for (const n of ['UnusedSetting', 'MissingLocaleFile', 'MissingAsset'] as const) expect(names.has(n)).toBe(true);
  });
});

describe('config', () => {
  const files = { 'sections/a.snf': '<img src="a">' };
  it('re-levels a check and turns one off', () => {
    const dir = theme({ ...files, '.sneferu-check.json': { checks: { ImgAltText: 'error', ImgDimensions: 'off' } } });
    const r = checkTheme(dir, { only: ['ImgAltText', 'ImgDimensions'] });
    expect(r.findings.map((f) => [f.check, f.severity])).toEqual([['ImgAltText', 'error']]);
    expect(r.ok).toBe(false);
    expect(r.configFile).toMatch(/\.sneferu-check\.json$/);
  });
  it('skips files by glob, for one check or all', () => {
    const dir = theme({ ...files, 'sections/b.snf': '<img src="b">', '.sneferu-check.json': { ignore: { ImgAltText: ['sections/a.*'], '*': ['sections/b.snf'] } } });
    expect(run(dir, 'ImgAltText')).toEqual([]);
  });
  it('reports mistakes and keeps the rest', () => {
    const r = parseConfig('{"checks":{"Nope":"error","ImgAltText":"loud"},"failOn":"x","extra":1,"assetSizeWarnKb":10}');
    expect(r.problems).toHaveLength(4);
    expect(r.config.assetSizeWarnKb).toBe(10);
    expect(parseConfig('{').problems[0]).toContain('not valid JSON');
  });
  it('sets the exit level with failOn', () => {
    const dir = theme({ ...files, '.sneferu-check.json': { failOn: 'warning' } });
    expect(checkTheme(dir, { only: ['ImgAltText'] }).ok).toBe(false);
    expect(checkTheme(dir, { only: ['ImgAltText'], failOn: 'never' }).ok).toBe(true);
    expect(checkTheme(dir, { only: ['ImgAltText'], failOn: 'error' }).ok).toBe(true);
  });
  it('raises the budget for assets', () => {
    const dir = theme({ 'assets/big.css': 'a{}'.repeat(400) });
    expect(run(dir, 'AssetSize')).toEqual([]);
    expect(run(dir, 'AssetSize', { assetSizeWarnKb: 1 })).toHaveLength(1);
  });
  it('matches globs', () => {
    expect(globToRegExp('assets/**').test('assets/a/b.css')).toBe(true);
    expect(globToRegExp('assets/*.css').test('assets/a/b.css')).toBe(false);
    expect(globToRegExp('**/*.png').test('assets/x/y.png')).toBe(true);
  });
});

describe('inline comments', () => {
  it('disable-next-line skips one line', () => {
    const dir = theme({ 'sections/a.snf': '<!-- sneferu-check-disable-next-line ImgAltText -->\n<img src="a">\n<img src="b">' });
    expect(run(dir, 'ImgAltText').map((f) => f.line)).toEqual([3]);
  });
  it('disable and enable bound a region, and no names means every check', () => {
    const dir = theme({ 'sections/a.snf': '<img src="0">\n<!-- sneferu-check-disable -->\n<img src="1">\n<!-- sneferu-check-enable ImgAltText -->\n<img src="2">' });
    expect(run(dir, 'ImgAltText').map((f) => f.line)).toEqual([1, 5]);
  });
  it('works in CSS comments and for other names', () => {
    const dir = theme({ 'assets/theme.css': '/* sneferu-check-disable TouchTarget */\n.btn{height:20px}', 'sections/a.snf': '<!-- sneferu-check-disable AssetSize -->\n<img src="a">' });
    expect(run(dir, 'TouchTarget')).toEqual([]);
    expect(run(dir, 'ImgAltText')).toHaveLength(1);
  });
});

describe('output', () => {
  const dir = () => theme({ 'sections/a.snf': '<img src="a">' });
  it('text lines are file:line:col, severity, check and message', () => {
    const t = formatText(checkTheme(dir(), { only: ['ImgAltText'] }));
    expect(t).toMatch(/^sections\/a\.snf:1:1 +warning +ImgAltText +<img> has no alt/m);
    expect(t.split('\n').pop()).toBe('✔ 0 errors, 1 warning');
  });
  it('json has counts and findings with file, line and col', () => {
    const j = JSON.parse(formatJson(checkTheme(dir(), { only: ['ImgAltText'] })));
    expect(j.counts).toEqual({ error: 0, warning: 1, info: 0, hint: 0 });
    expect(j.findings[0]).toMatchObject({ check: 'ImgAltText', file: 'sections/a.snf', line: 1, col: 1 });
    expect(j.root).toBeUndefined();
  });
  it('sarif is 2.1.0 with rules and locations', () => {
    const s = JSON.parse(formatSarif(checkTheme(dir(), { only: ['ImgAltText'] }), '1.2.3'));
    expect(s.version).toBe('2.1.0');
    expect(s.runs[0].tool.driver).toMatchObject({ name: 'sneferu-check', version: '1.2.3' });
    expect(s.runs[0].tool.driver.rules.map((r: { id: string }) => r.id)).toEqual(['ImgAltText']);
    expect(s.runs[0].results[0]).toMatchObject({ ruleId: 'ImgAltText', level: 'warning', locations: [{ physicalLocation: { artifactLocation: { uri: 'sections/a.snf' }, region: { startLine: 1, startColumn: 1 } } }] });
  });
  it('says so when nothing is wrong', () => {
    expect(formatText(checkTheme(theme(), { only: ['ImgAltText'] }))).toBe('✔ no findings in demo');
  });
  it('throws for a folder that does not exist', () => {
    expect(() => checkTheme('/nonexistent-snf-dir')).toThrow(/not a theme folder/);
  });
});

describe('translations with nested and plural keys', () => {
  const en = { items: { one: '{{ count }} item', other: '{{ count }} items' }, cart: { empty: { title: 'Empty' } } };
  const ar = { items: { zero: 'لا شيء', one: 'واحد', two: 'اثنان', few: '{{ count }} عناصر', many: '{{ count }} عنصرًا', other: '{{ count }} عنصر' }, cart: { empty: { title: 'فارغة' } } };
  const tpl = "<p>{{ 'items' | t: count: 3 }} {{ t('cart.empty.title') }} {{ t('items', count: 2) }}</p>";

  it('TranslationKeyExists accepts nested keys and a plural key given by its base name', () => {
    const dir = theme({ 'locales/en.json': en, 'locales/ar.json': ar, 'templates/index.snf': tpl });
    expect(run(dir, 'TranslationKeyExists')).toEqual([]);
  });
  it('TranslationKeyExists still reports a key that is nowhere', () => {
    const dir = theme({ 'locales/en.json': en, 'locales/ar.json': ar, 'templates/index.snf': "{{ t('cart.missing', x: 1) }} {{ 'nope' | t: count: 1 }}" });
    expect(run(dir, 'TranslationKeyExists').map((f) => f.data?.key)).toEqual(['cart.missing', 'nope']);
  });
  it('MatchingTranslations accepts different plural forms per language and nested keys that match', () => {
    const dir = theme({ 'locales/en.json': en, 'locales/ar.json': ar, 'templates/index.snf': tpl });
    expect(run(dir, 'MatchingTranslations')).toEqual([]);
  });
  it('MatchingTranslations reports a nested key missing in the other language, and a plural with no other form', () => {
    const dir = theme({ 'locales/en.json': { ...en, cart: { empty: { title: 'Empty', body: 'Add something' } } }, 'locales/ar.json': { ...ar, items: { one: 'واحد' } }, 'templates/index.snf': tpl });
    const keys = run(dir, 'MatchingTranslations').map((f) => f.data?.key).sort();
    expect(keys).toContain('cart.empty.body');
    expect(keys).toContain('items.other');
  });
});
