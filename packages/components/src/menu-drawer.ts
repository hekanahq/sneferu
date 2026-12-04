import { escapeAttr, escapeText, safeToken, toStr, type HkTag } from '@hekana/sneferu-core';
import { passthrough } from './attrs';
import { oneOf } from './css';
import { tagIcon } from './icon';
import { COMMERCE_STRINGS, str } from './strings';

const L = (ar: string, en: string) => ({ ar, en });
const SIDES = ['start', 'end'] as const;
const SHOW_ON = ['tablet', 'mobile', 'always'] as const;
/** The widths at which the menu button shows; wider than that it is hidden (desktop-first, as the responsive props). */
const ABOVE: Record<(typeof SHOW_ON)[number], string | null> = { tablet: '@media (min-width:1024px)', mobile: '@media (min-width:640px)', always: null };

export const MENU_DRAWER_CSS = [
  '.sn-menu-toggle{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-width:44px;min-height:44px;padding:0;font:inherit;color:inherit;background:transparent;border:0;cursor:pointer}',
  '.sn-menu-toggle:focus-visible,.sn-menu-close:focus-visible{outline:2px solid var(--hk-color-accent,currentColor);outline-offset:2px}',
  '.sn-menu-panel{position:fixed;inset-block:0;inset-inline-start:0;inset-inline-end:auto;margin:0;width:min(360px,88vw);max-width:100vw;height:100dvh;max-height:100dvh;padding:0;border:0;background:var(--hk-color-background,#fff);color:var(--hk-color-text,#111);overflow:hidden}',
  '.sn-menu-end .sn-menu-panel{inset-inline-start:auto;inset-inline-end:0}',
  '.sn-menu-panel::backdrop{background:rgb(0 0 0/.5)}',
  '.sn-menu-panel:not([open]){display:none}',
  '.sn-menu-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 16px;border-block-end:1px solid color-mix(in srgb,currentColor 14%,transparent)}',
  '.sn-menu-title{margin:0;font-size:1.125rem}',
  '.sn-menu-close{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;padding:0;border:0;background:transparent;color:inherit;cursor:pointer}',
  '.sn-menu-body{display:grid;align-content:start;gap:8px;padding:16px;overflow-y:auto;max-height:calc(100dvh - 61px)}',
  '@media (prefers-reduced-motion:no-preference){.sn-menu-panel[open]{animation:sn-menu-in .2s ease-out}}',
  '@keyframes sn-menu-in{from{opacity:0}to{opacity:1}}',
].join('');

/**
 * A menu button and the panel it opens: a modal drawer that slides over the page from the start
 * (or end) edge and holds the tag's children, usually the theme's menu links. The button shows at
 * tablet width and below by default, so a header can keep its full menu on a wide screen and this
 * drawer on a phone. Escape, the close button, the backdrop and following a link close it; focus
 * stays inside while it is open and goes back to the button after.
 */
export const hkMenuDrawer: HkTag = {
  name: 'hk-menu-drawer', version: 1, category: 'ui',
  props: {
    label: { type: 'text', label: L('وصف زر القائمة', 'Menu button label'), maxLength: 60, default: '' },
    title: { type: 'text', label: L('عنوان القائمة', 'Drawer title'), maxLength: 60, default: '' },
    showLabel: { type: 'boolean', label: L('إظهار النص بجانب الأيقونة', 'Show the label next to the icon'), default: false },
    side: { type: 'select', label: L('الجانب', 'Side'), options: [...SIDES], default: 'start' },
    showOn: { type: 'select', label: L('يظهر الزر على', 'Show the button on'), options: [...SHOW_ON], default: 'tablet' },
  },
  allowedParents: '*', allowedChildren: '*', responsive: [], bindable: '*', controller: 'menu-drawer', strings: COMMERCE_STRINGS,
  editor: { label: L('قائمة جانبية للموبايل', 'Mobile menu drawer'), group: 'ui', insertable: true },
  a11y: { labelProp: 'label' },
  render(p, c) {
    (c.cssOnce ?? c.css)(MENU_DRAWER_CSS);
    const s = `.sn-${c.id}`;
    const showOn = oneOf(SHOW_ON)(p.showOn) ?? 'tablet';
    const above = ABOVE[showOn];
    if (above) c.css(`${above}{${s} .sn-menu-toggle{display:none}}`);
    const side = oneOf(SIDES)(p.side) ?? 'start';
    const text = (v: unknown) => toStr(v).trim().slice(0, 60);
    const label = text(p.label) || str(c, 'menu');
    const title = text(p.title) || label;
    const pid = `${safeToken(c.id).replace(/ /g, '-')}-menu`;
    const x = passthrough(p, true);
    return `<div class="sn-${c.id} sn-menu-drawer${side === 'end' ? ' sn-menu-end' : ''}${x.cls}"${x.attrs} data-hk-controller="menu-drawer">`
      + `<button type="button" class="sn-menu-toggle" aria-haspopup="dialog" aria-expanded="false" aria-controls="${escapeAttr(pid)}"${p.showLabel === true ? '' : ` aria-label="${escapeAttr(label)}"`}>${tagIcon(c, 'menu', 24, 2)}${p.showLabel === true ? `<span>${escapeText(label)}</span>` : ''}</button>`
      + `<dialog id="${escapeAttr(pid)}" class="sn-menu-panel" aria-label="${escapeAttr(title)}">`
      + `<div class="sn-menu-head"><h2 class="sn-menu-title">${escapeText(title)}</h2>`
      + `<button type="button" class="sn-menu-close" data-hk-close aria-label="${escapeAttr(str(c, 'close'))}">${tagIcon(c, 'x', 20, 2)}</button></div>`
      + `<div class="sn-menu-body">${c.renderChildren()}</div></dialog>`
      + '</div>';
  },
};
