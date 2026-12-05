import { escapeAttr, escapeText, jsonAttr, safeToken, toStr, type HkTag, type TagRenderContext } from '@hekana/sneferu-core';
import { passthrough } from './attrs';
import { link } from './content';
import { iconSvg } from './icon';
import { VISUALLY_HIDDEN_CSS } from './search';
import { COMMERCE_STRINGS, str } from './strings';
import { INTERACTION_STRINGS } from './interaction-strings';

const L = (ar: string, en: string) => ({ ar, en });
const STRINGS = { ...COMMERCE_STRINGS, ...INTERACTION_STRINGS };
const text = (v: unknown, max = 200): string => toStr(v).trim().slice(0, max);
const t = (c: TagRenderContext, key: string): string => str(c, key, STRINGS);

export const PSEARCH_CSS = [
  '.sn-psearch{position:relative}',
  '.sn-psearch form{display:flex;flex-wrap:wrap;align-items:stretch;gap:8px}',
  '.sn-psearch .sn-search-label{flex-basis:100%}',
  '.sn-psearch input{flex:1 1 12em;min-width:0;min-height:44px;font:inherit}',
  '.sn-psearch-button{display:inline-flex;align-items:center;justify-content:center;gap:.5em;min-width:44px;min-height:44px;font:inherit;cursor:pointer}',
  '.sn-psearch-panel{position:absolute;inset-inline:0;inset-block-start:100%;z-index:30;max-height:70dvh;overflow-y:auto;background:var(--hk-color-background,#fff);color:var(--hk-color-text,#111);border:1px solid color-mix(in srgb,currentColor 18%,transparent);box-shadow:0 8px 24px rgb(0 0 0/.12)}',
  '.sn-psearch-panel[hidden],.sn-psearch-list[hidden],.sn-psearch-empty[hidden]{display:none}',
  '.sn-psearch-heading{padding:10px 12px 4px;font-size:.8125rem;font-weight:600;opacity:.7}',
  '.sn-psearch-option{display:block}',
  '.sn-psearch-link{display:flex;align-items:center;gap:12px;min-height:44px;padding:6px 12px;color:inherit;text-decoration:none}',
  '.sn-psearch-option[aria-selected=true] .sn-psearch-link,.sn-psearch-link:hover{background:color-mix(in srgb,currentColor 8%,transparent)}',
  '.sn-psearch-image{flex:none;width:44px;height:44px;object-fit:cover;border-radius:4px}',
  '.sn-psearch-title{flex:1;min-width:0}',
  '.sn-psearch-title mark{background:transparent;color:inherit;font-weight:700;text-decoration:underline}',
  '.sn-psearch-price{flex:none;white-space:nowrap}',
  '.sn-psearch-sold{flex:none;font-size:.8125rem;opacity:.7}',
  '.sn-psearch-all{border-block-start:1px solid color-mix(in srgb,currentColor 14%,transparent)}',
  '.sn-psearch-empty{margin:0;padding:12px}',
  '.sn-psearch input:focus-visible,.sn-psearch-button:focus-visible{outline:2px solid var(--hk-color-accent,currentColor);outline-offset:2px}',
  '.sn-psearch-option[aria-selected=true] .sn-psearch-link{outline:2px solid var(--hk-color-accent,currentColor);outline-offset:-2px}',
].join('');

export const hkPredictiveSearch: HkTag = {
  name: 'hk-predictive-search', version: 1, category: 'ui',
  props: {
    placeholder: { type: 'text', label: L('النص داخل الخانة', 'Placeholder') },
    label: { type: 'text', label: L('الوصف', 'Label'), default: '' },
    buttonLabel: { type: 'text', label: L('نص الزر', 'Button text') },
    showLabel: { type: 'boolean', label: L('إظهار الوصف', 'Show label'), default: false },
    icon: { type: 'boolean', label: L('أيقونة البحث', 'Search icon'), default: true },
    minChars: { type: 'number', label: L('أقل عدد حروف', 'Shortest query'), min: 1, max: 6, default: 2 },
  },
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*', controller: 'predictive-search',
  strings: STRINGS,
  editor: { label: L('بحث تنبؤي', 'Predictive search'), group: 'ui', insertable: true },
  a11y: { role: 'search', labelProp: 'label', keyboard: 'ArrowDown/ArrowUp choose a suggestion, Enter opens it, Esc closes the list' },
  render(p, c) {
    (c.cssOnce ?? c.css)(PSEARCH_CSS);
    const show = p.showLabel === true;
    if (!show) (c.cssOnce ?? c.css)(VISUALLY_HIDDEN_CSS);
    const label = text(p.label) || t(c, 'psearch_label');
    const base = safeToken(c.id).replace(/ /g, '-');
    const qid = `${base}-q`;
    const lid = `${base}-list`;
    const n = Math.round(Number(p.minChars));
    const minChars = Number.isFinite(n) ? Math.min(6, Math.max(1, n)) : 2;
    const placeholder = text(p.placeholder);
    const icon = p.icon === false ? '' : iconSvg('search', 20, 2);
    const btnText = text(p.buttonLabel) || (icon === '' ? label : '');
    const labels = {
      products: t(c, 'psearch_products'), collections: t(c, 'psearch_collections'), pages: t(c, 'psearch_pages'),
      queries: t(c, 'psearch_queries'), see_all: t(c, 'psearch_see_all'), none: t(c, 'psearch_none'), count: t(c, 'psearch_count'),
    };
    const x = passthrough(p, true);
    return `<div class="sn-${c.id} sn-psearch${x.cls}"${x.attrs} data-hk-controller="predictive-search" data-hk-config="${jsonAttr({ minChars, labels })}">`
      + `<form role="search" method="get" action="${escapeAttr(link(c, '/search'))}">`
      + `<label class="sn-search-label${show ? '' : ' sn-visually-hidden'}" for="${escapeAttr(qid)}">${escapeText(label)}</label>`
      + `<input id="${escapeAttr(qid)}" type="search" name="q" maxlength="100" autocomplete="off" enterkeyhint="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${escapeAttr(lid)}" aria-haspopup="listbox"${placeholder ? ` placeholder="${escapeAttr(placeholder)}"` : ''}>`
      + `<button type="submit" class="sn-psearch-button"${btnText ? '' : ` aria-label="${escapeAttr(label)}"`}>${icon}${escapeText(btnText)}</button></form>`
      + '<div class="sn-psearch-panel" hidden>'
      + `<div class="sn-psearch-list" id="${escapeAttr(lid)}" role="listbox" aria-label="${escapeAttr(label)}"></div>`
      + `<p class="sn-psearch-empty" hidden>${escapeText(labels.none)}</p></div>`
      + '<p class="sn-psearch-status sn-visually-hidden" role="status" aria-live="polite"></p></div>';
  },
};
