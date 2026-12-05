import { escapeAttr, escapeText, type HkTag } from '@hekana/sneferu-core';
import { passthrough } from './attrs';

const L = (ar: string, en: string) => ({ ar, en });

/**
 * The signed-in state of the shopper, filled in by the browser. The page HTML is shared between
 * every visitor (the host caches it), so it never carries who is signed in: the server prints the
 * signed-out part, and the `customer` controller swaps in the signed-in part after it asks the
 * host. `<hk-part name="out">` is what everyone gets first, `<hk-part name="in">` replaces it for a
 * signed-in shopper. Inside `in`, `<hk-customer-name>` shows the first name.
 */
export const hkCustomer: HkTag = {
  name: 'hk-customer',
  version: 1,
  category: 'ui',
  props: {},
  allowedParents: '*',
  allowedChildren: ['hk-part'],
  parts: ['in', 'out'],
  responsive: [],
  bindable: '*',
  controller: 'customer',
  editor: { label: L('حالة العميل', 'Customer state'), group: 'ui', insertable: true },
  render(p, c) {
    c.css(`.sn-${c.id}{display:contents}`);
    const x = passthrough(p);
    return `<span class="sn-${c.id} sn-customer${x.cls}"${x.attrs} data-hk-controller="customer">`
      + `<span data-hk-customer-state="out" style="display:contents">${c.renderChildren('out')}</span>`
      + `<span data-hk-customer-state="in" style="display:contents" hidden>${c.renderChildren('in')}</span></span>`;
  },
};

/** The shopper's first name, set in the browser. The server prints only `fallback` (empty by default). */
export const hkCustomerName: HkTag = {
  name: 'hk-customer-name',
  version: 1,
  category: 'ui',
  props: { fallback: { type: 'text', label: L('نص بديل', 'Fallback text'), maxLength: 40 } },
  allowedParents: '*',
  allowedChildren: [],
  responsive: [],
  bindable: '*',
  editor: { label: L('اسم العميل', 'Customer name'), group: 'ui', insertable: true },
  render(p, c) {
    const x = passthrough(p);
    const fb = typeof p.fallback === 'string' ? p.fallback.trim().slice(0, 40) : '';
    return `<span class="sn-${c.id} sn-customer-name${x.cls}"${x.attrs} data-hk-customer-name data-hk-customer-fallback="${escapeAttr(fb)}">${escapeText(fb)}</span>`;
  },
};
