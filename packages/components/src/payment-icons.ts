import { escapeAttr, escapeText, paymentMethods, type HkTag } from '@hekana/sneferu-core';
import { passthrough } from './attrs';

const L = (ar: string, en: string) => ({ ar, en });
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * The payment methods the store accepts, cash on delivery first. With no `methods` prop it reads
 * `store.payment_methods`; it prints nothing when the store accepts none. The label is the method's
 * name in the page language (a text label, not a logo, so nothing here can be someone else's mark).
 */
export const hkPaymentIcons: HkTag = {
  name: 'hk-payment-icons',
  version: 1,
  category: 'commerce',
  props: {
    methods: { type: 'data', label: L('طرق الدفع', 'Payment methods') },
    label: { type: 'text', label: L('عنوان القائمة', 'List label') },
  },
  allowedParents: '*',
  allowedChildren: [],
  responsive: [],
  bindable: '*',
  editor: { label: L('أيقونات الدفع', 'Payment icons'), group: 'commerce', insertable: true },
  render(p, c) {
    const raw = Array.isArray(p.methods) ? p.methods : isObj(c.data.store) ? c.data.store.payment_methods : [];
    const list = paymentMethods(raw, c.locale);
    if (list.length === 0) return '';
    const s = `.sn-${c.id}`;
    c.css(`${s}{display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0;list-style:none}`);
    c.css(`${s} li{display:inline-flex;align-items:center;min-height:28px;padding-inline:10px;font-size:.8125rem;border:1px solid color-mix(in srgb,currentColor 25%,transparent);border-radius:var(--hk-radius,6px)}`);
    const x = passthrough(p);
    const label = typeof p.label === 'string' && p.label.trim() !== '' ? p.label.trim().slice(0, 80) : c.locale === 'ar' ? 'طرق الدفع' : 'Payment methods';
    const items = list.map((m) => `<li data-method="${escapeAttr(m.id)}">${escapeText(m.label)}</li>`).join('');
    return `<ul class="sn-${c.id} sn-payment-icons${x.cls}"${x.attrs} aria-label="${escapeAttr(label)}">${items}</ul>`;
  },
};
