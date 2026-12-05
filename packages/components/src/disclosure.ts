import { escapeAttr, escapeText, jsonAttr, safeToken, toStr, type HkTag } from '@hekana/sneferu-core';
import { passthrough } from './attrs';
import { tagIcon } from './icon';
import { COMMERCE_STRINGS, str } from './strings';
import { INTERACTION_STRINGS } from './interaction-strings';

const L = (ar: string, en: string) => ({ ar, en });
const text = (v: unknown, max = 120): string => toStr(v).trim().slice(0, max);
const STRINGS = { ...COMMERCE_STRINGS, ...INTERACTION_STRINGS };
const FOCUS = '.sn-tab-button:focus-visible,.sn-accordion-item>summary:focus-visible,.sn-modal-trigger:focus-visible,.sn-modal-close:focus-visible{outline:2px solid var(--hk-color-accent,currentColor);outline-offset:2px}';

export const TABS_CSS = [
  '.sn-tab-list{display:flex;flex-wrap:wrap;gap:4px;margin-block-end:16px;border-block-end:1px solid color-mix(in srgb,currentColor 18%,transparent)}',
  '.sn-tab-button{min-height:44px;padding:8px 16px;font:inherit;color:inherit;background:transparent;border:0;border-block-end:2px solid transparent;cursor:pointer}',
  '.sn-tab-button[aria-selected=true]{border-block-end-color:var(--hk-color-accent,currentColor);font-weight:600}',
  '.sn-tab-heading{margin:0 0 8px;font-size:1.125rem}',
  '.sn-tab-panel+.sn-tab-panel{margin-block-start:24px}',
  '.sn-tabs[data-hk-ready] .sn-tab-heading{display:none}',
  '.sn-tabs[data-hk-ready] .sn-tab-panel+.sn-tab-panel{margin-block-start:0}',
  '.sn-tab-panel[hidden]{display:none}',
  FOCUS,
].join('');

export const ACCORDION_CSS = [
  '.sn-accordion-item{border-block-end:1px solid color-mix(in srgb,currentColor 18%,transparent)}',
  '.sn-accordion-item>summary{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px;padding:8px 0;list-style:none;cursor:pointer;font-weight:600}',
  '.sn-accordion-item>summary::-webkit-details-marker{display:none}',
  '.sn-accordion-item>summary::after{content:"";flex:none;width:8px;height:8px;border-inline-end:2px solid currentColor;border-block-end:2px solid currentColor;transform:rotate(45deg)}',
  '.sn-accordion-item[open]>summary::after{transform:rotate(-135deg)}',
  '.sn-accordion-body{padding-block-end:16px}',
  '@media (prefers-reduced-motion:no-preference){.sn-accordion-item>summary::after{transition:transform .15s ease}}',
].join('');

export const MODAL_CSS = [
  '.sn-modal-trigger{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px}',
  '.sn-modal-panel{position:fixed;inset:0;margin:auto;width:min(560px,92vw);max-height:88dvh;padding:0;border:0;border-radius:8px;overflow:auto;background:var(--hk-color-background,#fff);color:var(--hk-color-text,#111)}',
  '.sn-modal-panel::backdrop{background:rgb(0 0 0/.5)}',
  '.sn-modal-panel:not([open]){display:none}',
  '.sn-modal-panel:target:not([open]){display:block;box-shadow:0 0 0 100vmax rgb(0 0 0/.5)}',
  '.sn-modal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px;padding-inline-start:16px;border-block-end:1px solid color-mix(in srgb,currentColor 14%,transparent)}',
  '.sn-modal-title{margin:0;font-size:1.125rem}',
  '.sn-modal-close{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;color:inherit;text-decoration:none;cursor:pointer}',
  '.sn-modal-body{padding:16px}',
  '@media (prefers-reduced-motion:no-preference){.sn-modal-panel[open]{animation:sn-modal-in .18s ease-out}}',
  '@keyframes sn-modal-in{from{opacity:0}to{opacity:1}}',
].join('');

export const hkTab: HkTag = {
  name: 'hk-tab', version: 1, category: 'ui',
  props: { label: { type: 'text', label: L('عنوان التبويب', 'Tab title'), maxLength: 80, default: '' } },
  allowedParents: ['hk-tabs'], allowedChildren: '*', responsive: [], bindable: '*',
  editor: { label: L('تبويب', 'Tab'), group: 'ui', insertable: false },
  render(p, c) {
    const label = text(p.label, 80) || '—';
    const x = passthrough(p);
    return `<section class="sn-${c.id} sn-tab-panel${x.cls}"${x.attrs} data-hk-label="${escapeAttr(label)}"><h3 class="sn-tab-heading">${escapeText(label)}</h3>${c.renderChildren()}</section>`;
  },
};

export const hkTabs: HkTag = {
  name: 'hk-tabs', version: 1, category: 'ui',
  props: {
    label: { type: 'text', label: L('وصف التبويبات', 'Label for the tab list'), maxLength: 120, default: '' },
    initial: { type: 'number', label: L('التبويب الأول المفتوح', 'Tab shown first'), min: 1, max: 12, default: 1 },
  },
  allowedParents: '*', allowedChildren: ['hk-tab'], responsive: [], bindable: '*', controller: 'tabs',
  strings: STRINGS,
  editor: { label: L('تبويبات', 'Tabs'), group: 'ui', insertable: true },
  a11y: { labelProp: 'label', keyboard: 'ArrowLeft/ArrowRight (mirrored in RTL), Home, End' },
  render(p, c) {
    (c.cssOnce ?? c.css)(TABS_CSS);
    const n = Math.round(Number(p.initial));
    const config = { label: text(p.label) || str(c, 'tabs_label', STRINGS), initial: Number.isFinite(n) && n >= 1 ? Math.min(n, 12) : 1 };
    const x = passthrough(p, true);
    return `<div class="sn-${c.id} sn-tabs${x.cls}"${x.attrs} data-hk-controller="tabs" data-hk-config="${jsonAttr(config)}"><div class="sn-tab-panels">${c.renderChildren()}</div></div>`;
  },
};

export const hkAccordionItem: HkTag = {
  name: 'hk-accordion-item', version: 1, category: 'ui',
  props: {
    label: { type: 'text', label: L('العنوان', 'Title'), maxLength: 160, default: '' },
    open: { type: 'boolean', label: L('مفتوح من البداية', 'Open at first'), default: false },
  },
  allowedParents: ['hk-accordion'], allowedChildren: '*', responsive: [], bindable: '*',
  editor: { label: L('عنصر قابل للطي', 'Accordion item'), group: 'ui', insertable: false },
  render(p, c) {
    const x = passthrough(p);
    return `<details class="sn-${c.id} sn-accordion-item${x.cls}"${x.attrs} data-hk-item${p.open === true ? ' open' : ''}><summary>${escapeText(text(p.label, 160) || '—')}</summary><div class="sn-accordion-body">${c.renderChildren()}</div></details>`;
  },
};

export const hkAccordion: HkTag = {
  name: 'hk-accordion', version: 1, category: 'ui',
  props: { single: { type: 'boolean', label: L('عنصر واحد مفتوح في كل مرة', 'One item open at a time'), default: false } },
  allowedParents: '*', allowedChildren: ['hk-accordion-item'], responsive: [], bindable: '*', controller: 'accordion',
  editor: { label: L('أسئلة وأجوبة قابلة للطي', 'Accordion'), group: 'ui', insertable: true },
  a11y: { keyboard: 'Enter/Space toggle, ArrowUp/ArrowDown, Home, End move between headings' },
  render(p, c) {
    (c.cssOnce ?? c.css)(ACCORDION_CSS + FOCUS);
    const single = p.single === true;
    const group = `${safeToken(c.id).replace(/ /g, '-')}-group`;
    // children print `data-hk-item`; the parent marks its own items as done and names them for the native single-open rule
    const kids = c.renderChildren().replace(/<details ([^>]*?)data-hk-item(?=[\s>])/g, (_m, pre: string) => `<details ${pre}data-hk-item="done"${single ? ` name="${escapeAttr(group)}"` : ''}`);
    const x = passthrough(p);
    return `<div class="sn-${c.id} sn-accordion${x.cls}"${x.attrs} data-hk-controller="accordion" data-hk-config="${jsonAttr({ single })}">${kids}</div>`;
  },
};

export const hkModal: HkTag = {
  name: 'hk-modal', version: 1, category: 'ui',
  props: {
    label: { type: 'text', label: L('نص الزر', 'Button text'), maxLength: 80, default: '' },
    heading: { type: 'text', label: L('عنوان النافذة', 'Dialog title'), maxLength: 120, default: '' },
    anchor: { type: 'text', label: L('معرّف يفتح النافذة من أي رابط #', 'Id that opens it from any #link'), maxLength: 60, default: '' },
    variant: { type: 'select', label: L('نمط الزر', 'Button style'), options: ['solid', 'outline'], default: 'solid' },
  },
  allowedParents: '*', allowedChildren: '*', responsive: [], bindable: '*', controller: 'modal',
  strings: STRINGS,
  editor: { label: L('نافذة منبثقة', 'Modal'), group: 'ui', insertable: true },
  a11y: { keyboard: 'Esc closes, Tab stays inside, focus returns to the button' },
  render(p, c) {
    (c.cssOnce ?? c.css)(MODAL_CSS);
    const label = text(p.label, 80) || text(p.heading, 120) || str(c, 'menu', STRINGS);
    const title = text(p.heading, 120) || label;
    const anchor = safeToken(toStr(p.anchor)).replace(/ /g, '-');
    const id = anchor || `${safeToken(c.id).replace(/ /g, '-')}-modal`;
    const style = p.variant === 'outline' ? 'outline' : 'solid';
    const x = passthrough(p, true);
    return `<div class="sn-${c.id} sn-modal${x.cls}"${x.attrs} data-hk-controller="modal">`
      + `<a class="sn-btn sn-btn-${style} sn-modal-trigger" href="#${escapeAttr(id)}" role="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="${escapeAttr(id)}">${escapeText(label)}</a>`
      + `<dialog id="${escapeAttr(id)}" class="sn-modal-panel" aria-labelledby="${escapeAttr(id)}-title">`
      + `<div class="sn-modal-head"><h2 class="sn-modal-title" id="${escapeAttr(id)}-title">${escapeText(title)}</h2>`
      + `<a class="sn-modal-close" href="#" data-hk-close aria-label="${escapeAttr(str(c, 'close', STRINGS))}">${tagIcon(c, 'x', 20, 2)}</a></div>`
      + `<div class="sn-modal-body">${c.renderChildren()}</div></dialog></div>`;
  },
};
