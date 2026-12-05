import { escapeAttr, escapeText, jsonAttr, toStr, type HkTag, type TagRenderContext } from '@hekana/sneferu-core';
import { passthrough } from './attrs';
import { link } from './content';
import { VISUALLY_HIDDEN_CSS } from './search';
import { COMMERCE_STRINGS, str } from './strings';
import { INTERACTION_STRINGS, fill } from './interaction-strings';

const L = (ar: string, en: string) => ({ ar, en });
const STRINGS = { ...COMMERCE_STRINGS, ...INTERACTION_STRINGS };
const t = (c: TagRenderContext, key: string): string => str(c, key, STRINGS);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const txt = (v: unknown, max = 120): string => toStr(v).trim().slice(0, max);
const int = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null);
const ID = /^[A-Za-z][\w-]{0,59}$/;
const MAX_VALUES = 60;
const MAX_GROUPS = 12;

export const FILTERS_CSS = [
  '.sn-filters{display:grid;gap:16px}',
  '.sn-filter-group{display:grid;gap:4px;margin:0;padding:0;border:0;min-width:0}',
  '.sn-filter-group>legend{padding:0;margin-block-end:4px;font-weight:600}',
  '.sn-filter-check{display:flex;align-items:center;gap:10px;min-height:44px;cursor:pointer}',
  '.sn-filter-check input{flex:none;width:20px;height:20px;margin:0}',
  '.sn-filter-check input:disabled+span{opacity:.5}',
  '.sn-filter-count{opacity:.65;margin-inline-start:auto}',
  '.sn-filter-range{display:flex;gap:12px}',
  '.sn-filter-range label{display:grid;gap:4px;flex:1;min-width:0}',
  '.sn-filter-range input{min-height:44px;min-width:0;font:inherit}',
  '.sn-filters-actions{display:flex;flex-wrap:wrap;align-items:center;gap:12px}',
  '.sn-filters-actions .sn-btn{min-height:44px;cursor:pointer}',
  '.sn-filters-clear{display:inline-flex;align-items:center;min-height:44px}',
  '.sn-filters[aria-busy=true]{opacity:.6}',
  '.sn-filters input:focus-visible,.sn-filters-clear:focus-visible,.sn-filters .sn-btn:focus-visible{outline:2px solid var(--hk-color-accent,currentColor);outline-offset:2px}',
  '@media (prefers-reduced-motion:no-preference){.sn-filters{transition:opacity .15s ease}}',
].join('');

const check = (name: string, value: string, label: string, count: number | null, active: boolean, extra = '') =>
  `<label class="sn-filter-check"><input type="checkbox" name="${escapeAttr(name)}" value="${escapeAttr(value)}"${active ? ' checked' : ''}${extra}>`
  + `<span>${escapeText(label)}</span>${count === null ? '' : `<span class="sn-filter-count" aria-hidden="true">${count}</span>`}</label>`;

const values = (name: string, list: unknown): string => {
  if (!Array.isArray(list)) return '';
  let out = '';
  for (const v of list.slice(0, MAX_VALUES)) {
    if (!isObj(v)) continue;
    const value = txt(v.value, 120);
    if (!value) continue;
    const count = int(v.count);
    const active = v.active === true;
    out += check(name, value, txt(v.label, 120) || value, count, active, !active && count === 0 ? ' disabled' : '');
  }
  return out;
};

/** Currency units from minor units, for the number inputs (the URLs use whole units). */
const unit = (minor: number | null, round: 'floor' | 'ceil'): string => (minor === null ? '' : String(Math[round](minor / 100)));

export const hkFilters: HkTag = {
  name: 'hk-filters', version: 1, category: 'commerce',
  props: {
    facets: { type: 'data', label: L('بيانات التصفية', 'Facets') },
    target: { type: 'text', label: L('معرّف منطقة النتائج', 'Id of the results area'), maxLength: 60, default: '' },
    label: { type: 'text', label: L('الوصف', 'Label'), maxLength: 80, default: '' },
    applyLabel: { type: 'text', label: L('نص زر التطبيق', 'Apply button text'), maxLength: 40, default: '' },
  },
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*', controller: 'filters',
  strings: STRINGS,
  editor: { label: L('تصفية المنتجات', 'Product filters'), group: 'commerce', insertable: true },
  a11y: { labelProp: 'label' },
  render(p, c) {
    const f = isObj(p.facets) ? p.facets : null;
    if (!f) return '';
    (c.cssOnce ?? c.css)(FILTERS_CSS + VISUALLY_HIDDEN_CSS);
    const price = isObj(f.price) ? f.price : null;
    const min = price ? int(price.min) : null;
    const max = price ? int(price.max) : null;
    const showPrice = price !== null && min !== null && max !== null && max > min;
    const stock = isObj(f.in_stock) ? f.in_stock : null;
    const opts = (Array.isArray(f.options) ? f.options : []).filter(isObj).slice(0, MAX_GROUPS);
    const tags = Array.isArray(f.tags) ? f.tags : [];
    const hasOptions = opts.some((o) => Array.isArray(o.values) && o.values.length > 0);
    if (!showPrice && !stock && !hasOptions && tags.length === 0) return '';

    const label = txt(p.label, 80) || t(c, 'filters_label');
    const apply = txt(p.applyLabel, 40) || t(c, 'filters_apply');
    const target = ID.test(txt(p.target, 60)) ? txt(p.target, 60) : '';
    const action = link(c, f.action);
    const total = int(f.total) ?? 0;
    const active = int(f.active_count) ?? 0;
    const hidden = (Array.isArray(f.hidden) ? f.hidden : []).filter(isObj).slice(0, 6)
      .map((h) => `<input type="hidden" name="${escapeAttr(txt(h.name, 40))}" value="${escapeAttr(txt(h.value, 200))}">`).join('');
    const group = (title: string, body: string) => `<fieldset class="sn-filter-group"><legend>${escapeText(title)}</legend>${body}</fieldset>`;

    let body = hidden;
    if (showPrice && price) {
      const from = int(price.from);
      const to = int(price.to);
      const lo = unit(min, 'floor');
      const hi = unit(max, 'ceil');
      const field = (name: string, text: string, v: string) =>
        `<label><span>${escapeText(text)}</span><input type="number" inputmode="numeric" name="${name}" min="${lo}" max="${hi}" step="1" placeholder="${escapeAttr(name === 'price_min' ? lo : hi)}"${v ? ` value="${escapeAttr(v)}"` : ''}></label>`;
      body += group(t(c, 'filters_price'), `<div class="sn-filter-range">${field('price_min', t(c, 'filters_from'), unit(from, 'floor'))}${field('price_max', t(c, 'filters_to'), unit(to, 'ceil'))}</div>`);
    }
    if (stock) {
      const count = int(stock.count);
      body += group(t(c, 'filters_availability'), check('in_stock', '1', t(c, 'filters_in_stock'), count, stock.active === true));
    }
    for (const o of opts) {
      const name = txt(o.name, 60);
      const param = txt(o.param, 80);
      const inner = values(param, o.values);
      if (name && param && inner) body += group(name, inner);
    }
    const tagInner = values('tag', tags);
    if (tagInner) body += group(t(c, 'filters_tags'), tagInner);

    const clear = typeof f.clear_url === 'string' && f.clear_url ? link(c, f.clear_url) : '';
    const config = {
      target,
      total,
      labels: { results: t(c, 'filters_results'), failed: t(c, 'filters_failed') },
    };
    const x = passthrough(p, true);
    return `<form class="sn-${c.id} sn-filters${x.cls}"${x.attrs} method="get" action="${escapeAttr(action)}" aria-label="${escapeAttr(label)}" data-hk-controller="filters" data-hk-config="${jsonAttr(config)}">`
      + body
      + `<div class="sn-filters-actions"><button type="submit" class="sn-btn sn-btn-solid">${escapeText(apply)}</button>`
      + (clear && clear !== '#' && active > 0 ? `<a class="sn-filters-clear" href="${escapeAttr(clear)}">${escapeText(t(c, 'filters_clear'))}</a>` : '')
      + '</div>'
      + `<p class="sn-filters-status sn-visually-hidden" role="status" aria-live="polite">${escapeText(fill(t(c, 'filters_results'), { n: total }))}</p></form>`;
  },
};
