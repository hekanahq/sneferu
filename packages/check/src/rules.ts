import { parseTemplate } from '@hekana/sneferu-compiler';
import { GROUP_NAMES, PAGE_TYPES, TEMPLATE_EXTENSIONS, isTemplateFile } from '@hekana/sneferu-core';
import { findNodeAtLocation, parseTree } from 'jsonc-parser';
import { CATALOG, type CheckName } from './catalog';
import type { Finding } from './checks';
import { contrastRatio, parseHex } from './color';
import { kindOf, schemaOf, settingsOf, type ThemeIndex } from './theme-index';

type AstNode = ReturnType<typeof parseTemplate>['nodes'][number];
type El = Extract<AstNode, { t: 'el' }>;

export interface RuleOptions {
  contrast?: { min?: number; pairs?: [string, string][] };
}

/** Obsolete HTML elements and what to use instead. */
export const OBSOLETE_ELEMENTS: Readonly<Record<string, string>> = {
  center: 'text-align: center in CSS',
  font: 'CSS (color, font-size, font-family)',
  marquee: 'a CSS animation, or no motion',
  blink: 'nothing: blinking text fails accessibility rules',
  big: 'font-size in CSS',
  strike: '<s> or <del>',
  tt: '<code>',
  acronym: '<abbr>',
  frame: 'a normal section',
  frameset: 'a normal section',
  basefont: 'CSS',
  dir: '<ul>',
  applet: '<hk-custom-html> is not for plugins; remove it',
};

/** Sneferu tags that are deprecated: tag name to the tag to use instead. Empty until a tag is retired. */
export const DEPRECATED_TAGS: Record<string, string> = {};

const emit = (check: CheckName, f: Omit<Finding, 'check' | 'severity'> & { severity?: Finding['severity'] }): Finding => ({
  check,
  severity: CATALOG[check].severity,
  ...f,
});

function walk(nodes: AstNode[], fn: (n: AstNode) => void): void {
  for (const n of nodes) {
    fn(n);
    if (n.t === 'el') walk(n.children, fn);
    else if (n.t === 'if') {
      for (const b of n.branches) walk(b.body, fn);
      if (n.else) walk(n.else, fn);
    } else if (n.t === 'for') { walk(n.body, fn); if (n.else) walk(n.else, fn); } else if (n.t === 'capture') walk(n.body, fn);
  }
}

const hasAttr = (n: El, name: string) => n.attrs.some((a) => a.name === name);
function staticAttr(n: El, name: string): string | undefined {
  const a = n.attrs.find((x) => x.name === name);
  if (!a || a.parts.some((p) => typeof p !== 'string')) return undefined;
  return (a.parts as string[]).join('');
}

const HEADING_TAG = /^h([1-6])$/;
function headingLevel(n: El): number | undefined {
  const m = HEADING_TAG.exec(n.tag);
  if (m) return Number(m[1]);
  if (n.tag !== 'hk-heading') return undefined;
  const v = staticAttr(n, 'level');
  const lv = v === undefined ? undefined : /^h?([1-6])$/.exec(v.trim());
  return lv ? Number(lv[1]) : undefined;
}

function lineOf(text: string, offset: number): number {
  let line = 1;
  for (let i = 0; i < offset && i < text.length; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}

// ---------- template rules ----------

function templateRules(theme: ThemeIndex, texts: Map<string, string>, out: Finding[]): void {
  for (const [rel, text] of texts) {
    const parsed = parseTemplate(text, rel);
    const lines = text.split('\n');
    let prev = 0;
    const paginated = /hk-pagination|\bpaginate\b/.test(text);
    walk(parsed.nodes, (n) => {
      if (n.t === 'for') {
        const src = lines[n.loc.line - 1] ?? '';
        if (!paginated && n.limit === undefined && !n.limitExpr && /\b(products|collections?\b|categories|results|search)\b/.test(src)) {
          out.push(emit('LoopWithoutLimit', { message: `loop over "${n.as}" has no limit; add limit: N`, rel, line: n.loc.line, col: n.loc.col }));
        }
        return;
      }
      if (n.t !== 'el') return;
      const lv = headingLevel(n);
      if (lv !== undefined) {
        if (prev > 0 && lv > prev + 1) {
          out.push(emit('HeadingOrder', { message: `heading level ${lv} follows level ${prev}; do not skip a level`, rel, line: n.loc.line, col: n.loc.col, data: { level: lv, previous: prev } }));
        }
        prev = lv;
      }
      if (n.tag === 'img') {
        if (!(hasAttr(n, 'width') && hasAttr(n, 'height'))) {
          out.push(emit('ImgDimensions', { message: '<img> has no width and height; the page jumps when it loads', rel, line: n.loc.line, col: n.loc.col, data: { tag: 'img' } }));
        }
      } else if (n.tag === 'hk-image') {
        if (!(hasAttr(n, 'width') && hasAttr(n, 'height')) && !hasAttr(n, 'aspect-ratio')) {
          out.push(emit('ImgDimensions', { message: '<hk-image> has no width and height and no aspect-ratio; the page jumps when it loads', severity: 'info', rel, line: n.loc.line, col: n.loc.col, data: { tag: 'hk-image' } }));
        }
      }
      const obsolete = OBSOLETE_ELEMENTS[n.tag];
      if (obsolete) out.push(emit('DeprecatedTag', { message: `<${n.tag}> is obsolete; use ${obsolete}`, rel, line: n.loc.line, col: n.loc.col, data: { tag: n.tag } }));
      const dep = DEPRECATED_TAGS[n.tag];
      if (dep) out.push(emit('DeprecatedTag', { message: `<${n.tag}> is deprecated; use <${dep}>`, rel, line: n.loc.line, col: n.loc.col, data: { tag: n.tag, use: dep } }));
    });
  }
}

// ---------- structure rules ----------

function jsonOf(text: string): Record<string, unknown> | undefined {
  try {
    const v = JSON.parse(text);
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

function collectTypes(list: unknown, sections: Set<string>, blocks: Set<string>): void {
  if (!Array.isArray(list)) return;
  for (const s of list) {
    if (!s || typeof s !== 'object') continue;
    const o = s as { type?: unknown; blocks?: unknown };
    if (typeof o.type === 'string') sections.add(o.type);
    if (Array.isArray(o.blocks)) for (const b of o.blocks) if (b && typeof (b as { type?: unknown }).type === 'string') blocks.add((b as { type: string }).type);
  }
}

const NEEDS_DEFAULT = new Set(['text', 'textarea', 'rich_text', 'number', 'range', 'boolean', 'select', 'color', 'spacing', 'typography']);

function structureRules(theme: ThemeIndex, texts: Map<string, string>, out: Finding[]): void {
  // Page types and groups.
  for (const t of PAGE_TYPES) {
    if (!TEMPLATE_EXTENSIONS.some((e) => theme.files.includes(`templates/${t}${e}`))) {
      out.push(emit('MissingTemplate', { message: `no template for the ${t} page (templates/${t}${TEMPLATE_EXTENSIONS[0]})`, rel: 'theme.json', line: 1, col: 1, data: { page: t } }));
    }
  }
  for (const g of GROUP_NAMES) {
    if (!theme.files.includes(`groups/${g}.json`)) {
      out.push(emit('MissingGroup', { message: `no groups/${g}.json`, severity: g === 'announcement' ? 'info' : undefined, rel: 'theme.json', line: 1, col: 1, data: { group: g } }));
    }
  }

  // What is placed where.
  const placedSections = new Set<string>();
  const placedBlocks = new Set<string>();
  const groupSections = new Set<string>();
  for (const [rel, text] of texts) {
    if (kindOf(rel) !== 'template') continue;
    const s = schemaOf(text);
    const o = s && jsonOf(s.json);
    if (o) collectTypes(o.sections, placedSections, placedBlocks);
  }
  for (const rel of theme.files) {
    if (!/^groups\/[^/]+\.json$/.test(rel)) continue;
    const o = jsonOf(theme.text(rel) ?? '');
    if (o) {
      collectTypes(o.sections, groupSections, placedBlocks);
      collectTypes(o.sections, placedSections, new Set());
    }
  }

  // Sections and blocks.
  const allowedBlocks = new Set<string>();
  let blocksKnown = true;
  for (const [rel, text] of texts) {
    const kind = kindOf(rel);
    if (kind !== 'section' && kind !== 'block') continue;
    const s = schemaOf(text);
    const o = s && jsonOf(s.json);
    if (!s || !o) continue;
    const name = rel.split('/').pop()!.replace(/\.[^.]+$/, '');
    const base = kind === 'section' ? 'section' : 'block';

    for (const f of settingsOf(s.json, s.offset)) {
      if (f.type && NEEDS_DEFAULT.has(f.type) && f.default === undefined) {
        out.push(emit('SettingWithoutDefault', { message: `setting "${f.key}" (${f.type}) has no default`, rel, offset: f.offset, length: f.length, data: { key: f.key } }));
      }
    }

    if (kind === 'block') {
      const nested = o.blocks as { allowed?: unknown } | undefined;
      if (nested && Array.isArray(nested.allowed)) nested.allowed.forEach((b) => typeof b === 'string' && allowedBlocks.add(b));
      else if (nested) blocksKnown = false;
    }
    if (kind === 'section') {
      const blocks = o.blocks as { allowed?: unknown } | undefined;
      const allowed = blocks && Array.isArray(blocks.allowed) ? blocks.allowed.filter((x): x is string => typeof x === 'string') : undefined;
      if (blocks && !allowed) blocksKnown = false;
      allowed?.forEach((b) => allowedBlocks.add(b));
      if (allowed && allowed.length > 0 && o.presets === undefined && o.templates === undefined && !groupSections.has(name)) {
        out.push(emit('PresetMissing', { message: `section "${name}" takes blocks but has no presets`, rel, line: 1, col: 1 }));
      }
      if (!placedSections.has(name)) {
        out.push(emit('UnusedSection', { message: `section "${name}" is not placed in any template or group`, rel, line: 1, col: 1 }));
      }
    }
    void base;
  }
  if (blocksKnown) {
    for (const b of theme.blocks) {
      if (!allowedBlocks.has(b) && !placedBlocks.has(b)) {
        out.push(emit('UnusedBlock', { message: `block "${b}" is not allowed by any section`, rel: theme.fileOf('blocks', b), line: 1, col: 1 }));
      }
    }
  }

  // Theme settings.
  for (const f of theme.manifest.settings) {
    if (f.type && NEEDS_DEFAULT.has(f.type) && f.default === undefined) {
      out.push(emit('SettingWithoutDefault', { message: `theme setting "${f.key}" (${f.type}) has no default`, rel: 'theme.json', offset: f.offset, length: f.length, data: { key: f.key } }));
    }
  }
}

// ---------- translations ----------

const ARABIC = /[؀-ۿ]/;
const wordsOf = (v: string) => v.replace(/\{\{?[^}]*\}?\}/g, ' ').replace(/https?:\S+/g, ' ');

function translationRules(theme: ThemeIndex, out: Finding[]): void {
  const def = theme.manifest.defaultLocale ?? 'en';
  const defMap = theme.locales.get(def);
  for (const [code, map] of theme.locales) {
    if (code === def) continue;
    for (const [k, v] of map) {
      const rel = `locales/${code}.json`;
      const text = v.value.trim();
      if (!text) {
        out.push(emit('UntranslatedKey', { message: `"${k}" is empty in ${code}`, rel, offset: v.offset, length: v.length, data: { key: k, locale: code } }));
        continue;
      }
      const plain = wordsOf(text);
      const twoWords = /[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(plain);
      if (code === 'ar' && twoWords && !ARABIC.test(plain)) {
        out.push(emit('UntranslatedKey', { message: `"${k}" has no Arabic text in ar.json`, rel, offset: v.offset, length: v.length, data: { key: k, locale: code } }));
      } else if (code !== 'ar' && twoWords && defMap?.get(k)?.value.trim().toLowerCase() === text.toLowerCase()) {
        out.push(emit('UntranslatedKey', { message: `"${k}" is the ${def} text copied into ${code}`, rel, offset: v.offset, length: v.length, data: { key: k, locale: code } }));
      }
    }
  }
}

// ---------- CSS ----------

const blank = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
const INTERACTIVE = /^(button|a|input|select|textarea|summary)(?![\w-])|btn|button|\[role=["']?button/i;
const NOT_THE_TARGET = /^(svg|img|path|use|i|span|picture)\b|::|:before|:after|icon|\.ic\b|spinner|badge|dot|bar\b|divider|line/i;
/** The last compound selector of each comma part: the element the rule styles. */
const targets = (selector: string) => selector.split(',').map((p) => (p.trim().split(/\s*[\s>+~]\s*/).pop() ?? '').replace(/:(hover|focus|active|focus-visible|disabled|not\([^)]*\))/g, ''));
const FONT_URL = /\.(woff2?|ttf|otf|eot)(\?|#|$)|fonts\.(googleapis|gstatic)\.com/i;

function cssRules(theme: ThemeIndex, out: Finding[]): void {
  for (const rel of theme.files) {
    if (!rel.startsWith('assets/') || !rel.endsWith('.css')) continue;
    const raw = theme.text(rel);
    if (raw === undefined) continue;
    const css = blank(raw);

    for (const m of css.matchAll(/url\(\s*(['"]?)((?:https?:)?\/\/[^)'"\s]+)\1\s*\)/gi)) {
      const url = m[2]!;
      if (FONT_URL.test(url)) continue;
      out.push(emit('RemoteImageInCss', { message: `url(${url}) loads a file from another site`, rel, offset: m.index! + m[0].indexOf(url), length: url.length }));
    }

    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selector = m[1]!.trim();
      if (selector.startsWith('@')) continue;
      if (!targets(selector).some((t) => INTERACTIVE.test(t) && !NOT_THE_TARGET.test(t))) continue;
      const bodyStart = m.index! + m[0].indexOf('{') + 1;
      for (const d of m[2]!.matchAll(/(^|;)\s*(height|min-height|width|min-width)\s*:\s*([\d.]+)px\b/g)) {
        const px = Number(d[3]);
        if (px > 0 && px < 44) {
          const nameAt = bodyStart + d.index! + d[0].indexOf(d[2]!);
          out.push(emit('TouchTarget', { message: `${selector.replace(/\s+/g, ' ')}: ${d[2]} is ${px}px, under the 44px touch target`, rel, offset: nameAt, length: d[0].length - d[0].indexOf(d[2]!), data: { selector, property: d[2], px } }));
        }
      }
    }
  }
}

// ---------- colour tokens ----------

const DEFAULT_PAIRS: [string, string][] = [['text', 'background']];

/** Pairs named by convention: x-text, x-foreground or on-x on top of x. */
function conventionPairs(colors: Record<string, unknown>): [string, string][] {
  const out: [string, string][] = [];
  for (const k of Object.keys(colors)) {
    for (const fg of [`${k}-text`, `${k}-foreground`, `on-${k}`]) if (fg in colors) out.push([fg, k]);
  }
  return out;
}

function contrastRules(theme: ThemeIndex, opts: RuleOptions, out: Finding[]): void {
  const json = theme.text('theme.json');
  if (!json) return;
  const o = jsonOf(json);
  const colors = (o?.tokens as { colors?: Record<string, unknown> } | undefined)?.colors;
  if (!colors || typeof colors !== 'object') return;
  const min = opts.contrast?.min ?? 4.5;
  const tree = parseTree(json);
  for (const [fg, bg] of opts.contrast?.pairs ?? [...DEFAULT_PAIRS, ...conventionPairs(colors)]) {
    const a = typeof colors[fg] === 'string' ? parseHex(colors[fg] as string) : undefined;
    const b = typeof colors[bg] === 'string' ? parseHex(colors[bg] as string) : undefined;
    if (!a || !b) continue;
    const ratio = contrastRatio(a, b);
    if (ratio >= min) continue;
    const node = tree && findNodeAtLocation(tree, ['tokens', 'colors', fg]);
    out.push(emit('ColorContrast', {
      message: `colors.${fg} on colors.${bg} is ${ratio.toFixed(2)}:1; at least ${min}:1 is needed`,
      rel: 'theme.json',
      ...(node ? { offset: node.offset, length: node.length } : { line: 1, col: 1 }),
      data: { foreground: fg, background: bg, ratio: Math.round(ratio * 100) / 100, min },
    }));
  }
}

export function runRules(theme: ThemeIndex, opts: RuleOptions = {}): Finding[] {
  const out: Finding[] = [];
  const texts = new Map(theme.files.filter((p) => isTemplateFile(p)).map((p) => [p, theme.text(p) ?? ''] as const));
  templateRules(theme, texts, out);
  structureRules(theme, texts, out);
  translationRules(theme, out);
  cssRules(theme, out);
  contrastRules(theme, opts, out);
  return out;
}

export { lineOf };
