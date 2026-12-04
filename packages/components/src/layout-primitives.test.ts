import { describe, it, expect } from 'vitest';
import type { TagRenderContext } from '@hekana/sneferu-core';
import { hkCell, hkCluster, hkColumns, hkGrid, hkStack } from './layout';

const mk = (dir: 'rtl' | 'ltr' = 'rtl') => {
  const css: string[] = [];
  const c: TagRenderContext = { id: 'c1', css: (r) => css.push(r), controller: () => {}, data: {}, locale: dir === 'rtl' ? 'ar' : 'en', dir, t: (k) => k, url: (p) => p, renderChildren: () => '<i></i>' };
  return { c, css };
};
const LOGICAL_ONLY = /(?:^|[;{ ])(?:left|right|margin-left|margin-right|padding-left|padding-right|text-align:(?:left|right))/;

describe('hk-stack', () => {
  it('takes spacing tokens and responsive alignment', () => {
    const { c, css } = mk();
    hkStack.render({ gap: 'spacing.3', align: { base: 'start', mobile: 'stretch' }, justify: 'between' }, c);
    expect(css).toContain('.sn-c1{gap:var(--hk-space-3,16px)}');
    expect(css).toContain('.sn-c1{align-items:flex-start}');
    expect(css).toContain('@media (max-width:639px){.sn-c1{align-items:stretch}}');
    expect(css).toContain('.sn-c1{justify-content:space-between}');
  });
  it('still renders plain numbers and token vars', () => {
    const { c, css } = mk();
    hkStack.render({ gap: 'var(--hk-space-4,24px)' }, c);
    hkStack.render({ gap: 8 }, c);
    expect(css).toContain('.sn-c1{gap:var(--hk-space-4,24px)}');
    expect(css).toContain('.sn-c1{gap:8px}');
  });
  it('flags bad literal values (SN3072 source)', () => {
    expect(hkStack.validate!({ align: 'middle' })[0]).toContain('align="middle"');
    expect(hkStack.validate!({ align: 'start', gap: '8' })).toEqual([]);
  });
});

describe('hk-cluster', () => {
  it('wraps horizontally with gap, justify and align', () => {
    const { c, css } = mk();
    const html = hkCluster.render({ gap: { base: 8, tablet: 'spacing.4' }, justify: 'between', align: 'baseline' }, c);
    expect(html).toBe('<div class="sn-c1 sn-cluster"><i></i></div>');
    expect(css[0]).toBe('.sn-c1{display:flex;flex-direction:row;flex-wrap:wrap}');
    expect(css).toContain('.sn-c1{gap:8px}');
    expect(css).toContain('@media (max-width:1023px){.sn-c1{gap:var(--hk-space-4,24px)}}');
    expect(css).toContain('.sn-c1{justify-content:space-between}');
    expect(css).toContain('.sn-c1{align-items:baseline}');
  });
  it('centres the cross axis by default and can turn wrap off', () => {
    const { c, css } = mk();
    hkCluster.render({ wrap: false }, c);
    expect(css[0]).toBe('.sn-c1{display:flex;flex-direction:row}');
    expect(css).toContain('.sn-c1{align-items:center}');
  });
});

describe('hk-grid', () => {
  it('keeps auto-fill by default and switches to auto-fit on request', () => {
    const a = mk(); hkGrid.render({ minItem: 240 }, a.c);
    expect(a.css[0]).toBe('.sn-c1{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr))}');
    const b = mk(); hkGrid.render({ minItem: 240, autoFit: true }, b.c);
    expect(b.css[0]).toContain('repeat(auto-fit,');
  });
  it('aligns items and accepts gap tokens', () => {
    const { c, css } = mk();
    hkGrid.render({ columns: 2, gap: 'spacing.2', align: 'center', justify: 'end' }, c);
    expect(css).toContain('.sn-c1{gap:var(--hk-space-2,8px)}');
    expect(css).toContain('.sn-c1{align-items:center}');
    expect(css).toContain('.sn-c1{justify-items:end}');
  });
});

describe('hk-cell', () => {
  it('spans columns and rows per breakpoint', () => {
    const { c, css } = mk();
    hkCell.render({ span: { base: '2', mobile: 'full' }, rowSpan: 2, start: 1, align: 'end' }, c);
    expect(css).toContain('.sn-c1{grid-column:span 2/span 2}');
    expect(css).toContain('@media (max-width:639px){.sn-c1{grid-column:1/-1}}');
    expect(css).toContain('.sn-c1{grid-row:span 2/span 2}');
    expect(css).toContain('.sn-c1{grid-column-start:1}');
    expect(css).toContain('.sn-c1{align-self:flex-end}');
  });
  it('drops out-of-range spans and validates literals', () => {
    const { c, css } = mk();
    hkCell.render({ span: 99 }, c);
    expect(css).toEqual([]);
    expect(hkCell.validate!({ span: '13' })[0]).toContain('span="13"');
    expect(hkCell.validate!({ span: 'full', 'row-span': '3' })).toEqual([]);
    expect(hkCell.allowedParents).toEqual(['hk-grid']);
  });
});

describe('hk-columns', () => {
  it('lays out ratio presets and stacks on mobile', () => {
    const { c, css } = mk();
    hkColumns.render({ ratio: '1:2', gap: 'spacing.4' }, c);
    expect(css[0]).toBe('.sn-c1{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr)}');
    expect(css).toContain('.sn-c1{gap:var(--hk-space-4,24px)}');
    expect(css).toContain('@media (max-width:639px){.sn-c1{grid-template-columns:minmax(0,1fr)}}');
  });
  it('supports 3 and 4 columns, equal fallback when the ratio does not match', () => {
    const a = mk(); hkColumns.render({ columns: 3, ratio: '1:2:1' }, a.c);
    expect(a.css[0]).toContain('minmax(0,1fr) minmax(0,2fr) minmax(0,1fr)');
    const b = mk(); hkColumns.render({ columns: 4, ratio: '1:2' }, b.c);
    expect(b.css[0]).toContain('minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) minmax(0,1fr)');
  });
  it('reverses when stacked, stacks at tablet, or never', () => {
    const a = mk(); hkColumns.render({ reverseOnMobile: true }, a.c);
    expect(a.css).toContain('@media (max-width:639px){.sn-c1{display:flex;flex-direction:column-reverse}}');
    const b = mk(); hkColumns.render({ stackAt: 'tablet' }, b.c);
    expect(b.css.join('')).toContain('@media (max-width:1023px)');
    const n = mk(); hkColumns.render({ stackAt: 'never' }, n.c);
    expect(n.css.join('')).not.toContain('@media');
  });
  it('validates ratio against the column count', () => {
    expect(hkColumns.validate!({ columns: '3', ratio: '1:2' })[0]).toContain('has 2 columns');
    expect(hkColumns.validate!({ ratio: '5:5' })[0]).toContain('ratio="5:5"');
    expect(hkColumns.validate!({ columns: '5' })[0]).toContain('columns="5"');
    expect(hkColumns.validate!({ columns: '2', ratio: '2:1' })).toEqual([]);
  });
});

describe('RTL and LTR', () => {
  it('uses logical properties only and renders the same in both directions', () => {
    const run = (dir: 'rtl' | 'ltr') => {
      const { c, css } = mk(dir);
      hkStack.render({ align: 'start', justify: 'end', gap: 8 }, c);
      hkCluster.render({ justify: 'start' }, c);
      hkGrid.render({ columns: 3, justify: 'start' }, c);
      hkCell.render({ span: 2, start: 2 }, c);
      hkColumns.render({ ratio: '1:2', reverseOnMobile: true }, c);
      return css.join('\n');
    };
    expect(run('rtl')).toBe(run('ltr'));
    expect(run('rtl')).not.toMatch(LOGICAL_ONLY);
  });
});
