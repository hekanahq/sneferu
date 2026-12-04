import type { HkTag } from '@hekana/sneferu-core';
import { colorSchemeClass, spacingLength } from '@hekana/sneferu-core';
import { BP_MEDIA, colorVar, oneOf, px, responsiveCss, spacingRules } from './css';
import { passthrough } from './attrs';
import { backdropHtml } from './media-css';

const L = (ar: string, en: string) => ({ ar, en });
const editor = (ar: string, en: string, group = 'layout') => ({ label: L(ar, en), group, insertable: true });

/** The `background-*` props of a section or container, as the backdrop layer takes them. */
const backdropOf = (p: Record<string, unknown>) => ({ image: p.backgroundImage, focal: p.backgroundFocal, fit: p.backgroundFit, overlay: p.backgroundOverlay, video: p.backgroundVideo, poster: p.backgroundPoster, priority: p.backgroundPriority });
/** Compile-time check of the literal background props (SN3072). */
const backdropCheck = (l: Record<string, string>): string[] => [
  ...(l['background-fit'] !== undefined && !l['background-fit'].includes('{') && !(['cover', 'contain'] as readonly string[]).includes(l['background-fit']) ? [`background-fit="${l['background-fit'].slice(0, 20)}" is not one of cover, contain`] : []),
];

export const hkSection: HkTag = {
  name: 'hk-section', version: 1, category: 'layout',
  props: {
    fullBleed: { type: 'boolean', label: L('بعرض الشاشة', 'Full bleed'), default: false },
    background: { type: 'color', label: L('الخلفية', 'Background') },
    paddingY: { type: 'number', label: L('المسافة الرأسية', 'Vertical padding'), min: 0, max: 240, default: 64, responsive: true },
    scheme: { type: 'text', label: L('مجموعة الألوان', 'Colour scheme'), maxLength: 32 },
    padding: { type: 'spacing', label: L('الحشو', 'Padding'), max: 240, responsive: true },
    margin: { type: 'spacing', label: L('الهامش', 'Margin'), max: 240, responsive: true },
    backgroundImage: { type: 'image_pair', label: L('صورة الخلفية', 'Background image') },
    backgroundFocal: { type: 'focal_point', label: L('نقطة التركيز', 'Focal point') },
    backgroundFit: { type: 'select', label: L('ملاءمة الصورة', 'Image fit'), options: ['cover', 'contain'], default: 'cover' },
    backgroundOverlay: { type: 'overlay', label: L('طبقة التعتيم', 'Overlay') },
    backgroundVideo: { type: 'video', label: L('فيديو الخلفية', 'Background video') },
    backgroundPoster: { type: 'image', label: L('صورة الفيديو', 'Video poster') },
    backgroundPriority: { type: 'boolean', label: L('صورة أعلى الصفحة (تحميل فوري)', 'Above the fold (load first)'), default: false },
  },
  allowedParents: '*', allowedChildren: '*', responsive: ['paddingY'], bindable: '*', editor: editor('قسم', 'Section'),
  validate: backdropCheck,
  render(p, c) {
    const s = `.sn-${c.id}`;
    const bg = colorVar(p.background);
    if (bg) c.css(`${s}{background:${bg}}`);
    if (p.fullBleed !== true) c.css(`${s}>.sn-inner{max-width:var(--hk-content-width,1280px);margin-inline:auto;padding-inline:var(--hk-gutter,16px)}`);
    responsiveCss(s, 'padding-block', p.paddingY ?? 64, (v) => px(v, 240)).forEach(c.css);
    if (p.padding !== undefined) spacingRules(s, 'padding', p.padding).forEach(c.css);
    if (p.margin !== undefined) spacingRules(s, 'margin', p.margin).forEach(c.css);
    const x = passthrough(p);
    const sc = colorSchemeClass(p.scheme);
    if (sc) x.cls += ` ${sc}`;
    const bgl = backdropHtml(c, backdropOf(p));
    return `<section class="sn-${c.id}${bgl ? ' sn-has-bg' : ''}${x.cls}"${x.attrs}>${bgl}<div class="sn-inner">${c.renderChildren()}</div></section>`;
  },
};

export const hkContainer: HkTag = {
  name: 'hk-container', version: 1, category: 'layout',
  props: {
    maxWidth: { type: 'number', label: L('أقصى عرض', 'Max width'), min: 200, max: 1920 },
    paddingX: { type: 'number', label: L('المسافة الأفقية', 'Horizontal padding'), min: 0, max: 120, default: 16, responsive: true },
    scheme: { type: 'text', label: L('مجموعة الألوان', 'Colour scheme'), maxLength: 32 },
    padding: { type: 'spacing', label: L('الحشو', 'Padding'), max: 240, responsive: true },
    margin: { type: 'spacing', label: L('الهامش', 'Margin'), max: 240, responsive: true },
    backgroundImage: { type: 'image_pair', label: L('صورة الخلفية', 'Background image') },
    backgroundFocal: { type: 'focal_point', label: L('نقطة التركيز', 'Focal point') },
    backgroundFit: { type: 'select', label: L('ملاءمة الصورة', 'Image fit'), options: ['cover', 'contain'], default: 'cover' },
    backgroundOverlay: { type: 'overlay', label: L('طبقة التعتيم', 'Overlay') },
    backgroundVideo: { type: 'video', label: L('فيديو الخلفية', 'Background video') },
    backgroundPoster: { type: 'image', label: L('صورة الفيديو', 'Video poster') },
    backgroundPriority: { type: 'boolean', label: L('صورة أعلى الصفحة (تحميل فوري)', 'Above the fold (load first)'), default: false },
  },
  allowedParents: '*', allowedChildren: '*', responsive: ['paddingX'], bindable: '*', editor: editor('حاوية', 'Container'),
  validate: backdropCheck,
  render(p, c) {
    const s = `.sn-${c.id}`;
    const mw = px(p.maxWidth, 1920);
    c.css(`${s}{margin-inline:auto;max-width:${mw ?? 'var(--hk-content-width,1280px)'}}`);
    responsiveCss(s, 'padding-inline', p.paddingX ?? 16, (v) => px(v, 120)).forEach(c.css);
    if (p.padding !== undefined) spacingRules(s, 'padding', p.padding).forEach(c.css);
    if (p.margin !== undefined) spacingRules(s, 'margin', p.margin).forEach(c.css);
    const x = passthrough(p);
    const sc = colorSchemeClass(p.scheme);
    if (sc) x.cls += ` ${sc}`;
    const bgl = backdropHtml(c, backdropOf(p));
    return `<div class="sn-${c.id}${bgl ? ' sn-has-bg' : ''}${x.cls}"${x.attrs}>${bgl}${c.renderChildren()}</div>`;
  },
};

const DIR = oneOf(['row', 'column'] as const);

/** Spacing for a gap: a number, a `spacing.*` token path, a `var(--hk-*)` token, or a numeric string. */
const gapLen = (v: unknown): string | null => spacingLength(v, 0, 160) ?? px(v, 160);

const ITEMS: Record<string, string> = { start: 'flex-start', center: 'center', end: 'flex-end', stretch: 'stretch', baseline: 'baseline' };
const JUSTIFY: Record<string, string> = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between', around: 'space-around', evenly: 'space-evenly' };
const itemsOf = (v: unknown): string | null => (typeof v === 'string' && Object.hasOwn(ITEMS, v) ? ITEMS[v]! : null);
const justifyOf = (v: unknown): string | null => (typeof v === 'string' && Object.hasOwn(JUSTIFY, v) ? JUSTIFY[v]! : null);

const ALIGN_OPTIONS = ['start', 'center', 'end', 'stretch', 'baseline'];
const JUSTIFY_OPTIONS = ['start', 'center', 'end', 'between', 'around', 'evenly'];
const prop = {
  gap: (def: number) => ({ type: 'number' as const, label: L('المسافة', 'Gap'), min: 0, max: 160, default: def, responsive: true }),
  align: () => ({ type: 'select' as const, label: L('المحاذاة', 'Align'), options: ALIGN_OPTIONS, responsive: true }),
  justify: () => ({ type: 'select' as const, label: L('التوزيع', 'Justify'), options: JUSTIFY_OPTIONS, responsive: true }),
};

/** Every responsive rule for one flex/grid container's gap, align-items and justify-content. */
function flowRules(s: string, p: Record<string, unknown>, gapDefault: number, c: { css(rule: string): void }): void {
  responsiveCss(s, 'gap', p.gap ?? gapDefault, gapLen).forEach(c.css);
  if (p.align !== undefined) responsiveCss(s, 'align-items', p.align, itemsOf).forEach(c.css);
  if (p.justify !== undefined) responsiveCss(s, 'justify-content', p.justify, justifyOf).forEach(c.css);
}

const bad = (name: string, v: string | undefined, options: readonly string[]): string[] => (v !== undefined && !v.includes('{') && !options.includes(v) ? [`${name}="${v.slice(0, 30)}" is not one of ${options.join(', ')}`] : []);
const badInt = (name: string, v: string | undefined, min: number, max: number): string[] => (v !== undefined && !/\{/.test(v) && !(/^\d{1,3}$/.test(v) && +v >= min && +v <= max) ? [`${name}="${v.slice(0, 30)}" must be a whole number from ${min} to ${max}`] : []);

export const hkStack: HkTag = {
  name: 'hk-stack', version: 1, category: 'layout',
  props: {
    direction: { type: 'select', label: L('الاتجاه', 'Direction'), options: ['row', 'column'], default: 'column', responsive: true },
    gap: prop.gap(16),
    align: { ...prop.align(), options: ['start', 'center', 'end', 'stretch'] },
    justify: { ...prop.justify(), options: ['start', 'center', 'end', 'between'] },
    wrap: { type: 'boolean', label: L('التفاف', 'Wrap'), default: false },
  },
  allowedParents: '*', allowedChildren: '*', responsive: ['direction', 'gap', 'align', 'justify'], bindable: '*', editor: editor('صف/عمود', 'Stack'),
  validate: (l) => [...bad('direction', l.direction, ['row', 'column']), ...bad('align', l.align, ['start', 'center', 'end', 'stretch']), ...bad('justify', l.justify, ['start', 'center', 'end', 'between'])],
  render(p, c) {
    const s = `.sn-${c.id}`;
    c.css(`${s}{display:flex}`);
    responsiveCss(s, 'flex-direction', p.direction ?? 'column', DIR).forEach(c.css);
    flowRules(s, p, 16, c);
    if (p.wrap === true) c.css(`${s}{flex-wrap:wrap}`);
    const x = passthrough(p);
    return `<div class="sn-${c.id}${x.cls}"${x.attrs}>${c.renderChildren()}</div>`;
  },
};

export const hkCluster: HkTag = {
  name: 'hk-cluster', version: 1, category: 'layout',
  props: {
    gap: prop.gap(12),
    align: { ...prop.align(), default: 'center' },
    justify: prop.justify(),
    wrap: { type: 'boolean', label: L('التفاف', 'Wrap'), default: true },
  },
  allowedParents: '*', allowedChildren: '*', responsive: ['gap', 'align', 'justify'], bindable: '*', editor: editor('مجموعة أفقية', 'Cluster'),
  validate: (l) => [...bad('align', l.align, ALIGN_OPTIONS), ...bad('justify', l.justify, JUSTIFY_OPTIONS)],
  render(p, c) {
    const s = `.sn-${c.id}`;
    c.css(`${s}{display:flex;flex-direction:row${p.wrap === false ? '' : ';flex-wrap:wrap'}}`);
    flowRules(s, { ...p, align: p.align ?? 'center' }, 12, c);
    const x = passthrough(p);
    return `<div class="sn-${c.id} sn-cluster${x.cls}"${x.attrs}>${c.renderChildren()}</div>`;
  },
};

export const hkGrid: HkTag = {
  name: 'hk-grid', version: 1, category: 'layout',
  props: {
    columns: { type: 'range', label: L('الأعمدة', 'Columns'), min: 1, max: 12, default: 3, responsive: true },
    gap: prop.gap(24),
    minItem: { type: 'number', label: L('أقل عرض للعنصر', 'Min item width'), min: 80, max: 600 },
    autoFit: { type: 'boolean', label: L('طي الأعمدة الفارغة', 'Collapse empty tracks (auto-fit)'), default: false },
    align: prop.align(),
    justify: { ...prop.justify(), options: ['start', 'center', 'end'] },
  },
  allowedParents: '*', allowedChildren: '*', responsive: ['columns', 'gap', 'align', 'justify'], bindable: '*', editor: editor('شبكة', 'Grid'),
  validate: (l) => [...badInt('columns', l.columns, 1, 12), ...bad('align', l.align, ALIGN_OPTIONS), ...bad('justify', l.justify, ['start', 'center', 'end'])],
  render(p, c) {
    const s = `.sn-${c.id}`;
    const min = px(p.minItem, 600);
    if (min) c.css(`${s}{display:grid;grid-template-columns:repeat(${p.autoFit === true ? 'auto-fit' : 'auto-fill'},minmax(min(100%,${min}),1fr))}`);
    else {
      const cols = (v: unknown) => { const n = typeof v === 'number' ? v : Number(v); return Number.isInteger(n) && n >= 1 && n <= 12 ? `repeat(${n},minmax(0,1fr))` : null; };
      c.css(`${s}{display:grid}`);
      responsiveCss(s, 'grid-template-columns', p.columns ?? 3, cols).forEach(c.css);
    }
    responsiveCss(s, 'gap', p.gap ?? 24, gapLen).forEach(c.css);
    if (p.align !== undefined) responsiveCss(s, 'align-items', p.align, itemsOf).forEach(c.css);
    if (p.justify !== undefined) responsiveCss(s, 'justify-items', p.justify, oneOf(['start', 'center', 'end'] as const)).forEach(c.css);
    const x = passthrough(p);
    return `<div class="sn-${c.id} sn-grid${x.cls}"${x.attrs}>${c.renderChildren()}</div>`;
  },
};

const SPAN = (v: unknown): string | null => {
  if (v === 'full') return 'grid-column:1/-1';
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? `grid-column:span ${n}/span ${n}` : null;
};
const ROW_SPAN = (v: unknown): string | null => { const n = typeof v === 'number' ? v : Number(v); return Number.isInteger(n) && n >= 1 && n <= 12 ? `grid-row:span ${n}/span ${n}` : null; };

/** One cell of an <hk-grid>: spans several columns or rows, or pins itself to a column. */
export const hkCell: HkTag = {
  name: 'hk-cell', version: 1, category: 'layout',
  props: {
    span: { type: 'text', label: L('عدد الأعمدة (1-12 أو full)', 'Column span (1-12 or full)'), default: '1', responsive: true },
    rowSpan: { type: 'range', label: L('عدد الصفوف', 'Row span'), min: 1, max: 12, default: 1, responsive: true },
    start: { type: 'range', label: L('عمود البداية', 'Start column'), min: 1, max: 12, responsive: true },
    align: { type: 'select', label: L('محاذاة رأسية', 'Vertical align'), options: ['start', 'center', 'end', 'stretch'], responsive: true },
  },
  allowedParents: ['hk-grid'], allowedChildren: '*', responsive: ['span', 'rowSpan', 'start', 'align'], bindable: '*', editor: editor('خلية', 'Grid cell'),
  validate: (l) => [
    ...(l.span !== undefined && !l.span.includes('{') && l.span !== 'full' && !(/^\d{1,2}$/.test(l.span) && +l.span >= 1 && +l.span <= 12) ? [`span="${l.span.slice(0, 20)}" must be 1 to 12 or "full"`] : []),
    ...badInt('row-span', l['row-span'], 1, 12), ...badInt('start', l.start, 1, 12), ...bad('align', l.align, ['start', 'center', 'end', 'stretch']),
  ],
  render(p, c) {
    const s = `.sn-${c.id}`;
    if (p.span !== undefined) responsiveCss(s, 'grid-column', p.span, (v) => { const d = SPAN(v); return d === null ? null : d.slice('grid-column:'.length); }).forEach(c.css);
    if (p.rowSpan !== undefined) responsiveCss(s, 'grid-row', p.rowSpan, (v) => { const d = ROW_SPAN(v); return d === null ? null : d.slice('grid-row:'.length); }).forEach(c.css);
    if (p.start !== undefined) responsiveCss(s, 'grid-column-start', p.start, (v) => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 12 ? String(n) : null; }).forEach(c.css);
    if (p.align !== undefined) responsiveCss(s, 'align-self', p.align, itemsOf).forEach(c.css);
    const x = passthrough(p);
    return `<div class="sn-${c.id}${x.cls}"${x.attrs}>${c.renderChildren()}</div>`;
  },
};

/** Column ratio presets: each preset is the relative width of its columns, start to end. */
export const COLUMN_RATIOS: Readonly<Record<string, readonly number[]>> = {
  '1:1': [1, 1], '1:2': [1, 2], '2:1': [2, 1], '1:3': [1, 3], '3:1': [3, 1],
  '1:1:1': [1, 1, 1], '1:2:1': [1, 2, 1], '2:1:1': [2, 1, 1], '1:1:2': [1, 1, 2],
  '1:1:1:1': [1, 1, 1, 1], '2:1:1:1': [2, 1, 1, 1],
};
const ratioFor = (n: number, ratio: unknown): readonly number[] => {
  const r = typeof ratio === 'string' && Object.hasOwn(COLUMN_RATIOS, ratio) ? COLUMN_RATIOS[ratio]! : undefined;
  return r && r.length === n ? r : Array.from({ length: n }, () => 1);
};

export const hkColumns: HkTag = {
  name: 'hk-columns', version: 1, category: 'layout',
  props: {
    columns: { type: 'range', label: L('عدد الأعمدة', 'Columns'), min: 2, max: 4, default: 2 },
    ratio: { type: 'select', label: L('النسبة', 'Ratio'), options: Object.keys(COLUMN_RATIOS), default: '1:1' },
    gap: prop.gap(24),
    align: prop.align(),
    stackAt: { type: 'select', label: L('الطي عند', 'Stack at'), options: ['mobile', 'tablet', 'never'], default: 'mobile' },
    reverseOnMobile: { type: 'boolean', label: L('عكس الترتيب عند الطي', 'Reverse when stacked'), default: false },
  },
  allowedParents: '*', allowedChildren: '*', responsive: ['gap', 'align'], bindable: '*', editor: editor('أعمدة', 'Columns'),
  validate(l) {
    const out = [...badInt('columns', l.columns, 2, 4), ...bad('ratio', l.ratio, Object.keys(COLUMN_RATIOS)), ...bad('stack-at', l['stack-at'], ['mobile', 'tablet', 'never']), ...bad('align', l.align, ALIGN_OPTIONS)];
    const n = l.columns !== undefined && /^[2-4]$/.test(l.columns) ? Number(l.columns) : l.ratio !== undefined && Object.hasOwn(COLUMN_RATIOS, l.ratio) ? COLUMN_RATIOS[l.ratio]!.length : 2;
    if (l.ratio !== undefined && Object.hasOwn(COLUMN_RATIOS, l.ratio) && COLUMN_RATIOS[l.ratio]!.length !== n) out.push(`ratio="${l.ratio}" has ${COLUMN_RATIOS[l.ratio]!.length} columns but columns="${n}"`);
    return out;
  },
  render(p, c) {
    const s = `.sn-${c.id}`;
    const given = typeof p.ratio === 'string' && Object.hasOwn(COLUMN_RATIOS, p.ratio) ? COLUMN_RATIOS[p.ratio]!.length : 2;
    const asked = typeof p.columns === 'number' ? p.columns : Number(p.columns);
    const n = Number.isInteger(asked) && asked >= 2 && asked <= 4 ? asked : given;
    const tracks = ratioFor(n, p.ratio).map((r) => `minmax(0,${r}fr)`).join(' ');
    c.css(`${s}{display:grid;grid-template-columns:${tracks}}`);
    responsiveCss(s, 'gap', p.gap ?? 24, gapLen).forEach(c.css);
    if (p.align !== undefined) responsiveCss(s, 'align-items', p.align, itemsOf).forEach(c.css);
    const at = p.stackAt === 'tablet' ? 'tablet' : p.stackAt === 'never' ? null : 'mobile';
    if (at) c.css(`${BP_MEDIA[at]}{${s}{${p.reverseOnMobile === true ? 'display:flex;flex-direction:column-reverse' : 'grid-template-columns:minmax(0,1fr)'}}}`);
    const x = passthrough(p);
    return `<div class="sn-${c.id} sn-columns${x.cls}"${x.attrs}>${c.renderChildren()}</div>`;
  },
};
