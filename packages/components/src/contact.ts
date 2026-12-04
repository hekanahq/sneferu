import { escapeAttr, escapeText, safeToken, toStr, type HkTag, type TagRenderContext } from '@hekana/sneferu-core';
import { passthrough } from './attrs';
import { VISUALLY_HIDDEN_CSS } from './search';

const L = (ar: string, en: string) => ({ ar, en });
const BUILTIN = {
  name: L('الاسم', 'Name'),
  email: L('البريد الإلكتروني', 'Email address'),
  phone: L('رقم الموبايل (اختياري)', 'Phone (optional)'),
  order: L('رقم الطلب (اختياري)', 'Order number (optional)'),
  subject: L('الموضوع', 'Subject'),
  message: L('رسالتك', 'Message'),
  button: L('إرسال', 'Send'),
  success: L('وصلتنا رسالتك. هنرد عليك قريباً.', 'Your message was sent. We will reply soon.'),
  invalid: L('راجع الخانات المحددة.', 'Check the highlighted fields.'),
  failed: L('تعذّر إرسال الرسالة. حاول مرة أخرى.', 'Could not send the message. Try again.'),
  defaultSubject: L('رسالة من صفحة التواصل', 'Message from the contact page'),
};

/** The limits of Hekana's store contact endpoint (POST /storefront/:storeSlug/support/messages). */
export const CONTACT_LIMITS = Object.freeze({
  name: [2, 100], email: [3, 255], phone: [0, 30], orderNumber: [0, 64], subject: [3, 200], message: [10, 5000],
} as const);

const text = (v: unknown, max = 200): string => toStr(v).trim().slice(0, max);
const pick = (p: Record<string, unknown>, key: string, c: TagRenderContext, fallback: { ar: string; en: string }): string => text(p[key]) || fallback[c.locale];

export const hkContactForm: HkTag = {
  name: 'hk-contact-form',
  version: 1,
  category: 'ui',
  props: {
    showPhone: { type: 'boolean', label: L('خانة الموبايل', 'Phone field'), default: true },
    showOrder: { type: 'boolean', label: L('خانة رقم الطلب', 'Order number field'), default: false },
    showSubject: { type: 'boolean', label: L('خانة الموضوع', 'Subject field'), default: true },
    subject: { type: 'text', label: L('الموضوع لما الخانة مخفية', 'Subject when the field is hidden') },
    buttonLabel: { type: 'text', label: L('نص الزر', 'Button text') },
    successMessage: { type: 'text', label: L('رسالة النجاح', 'Success message') },
  },
  allowedParents: '*',
  allowedChildren: [],
  responsive: [],
  bindable: '*',
  controller: 'contact',
  editor: { label: L('نموذج التواصل', 'Contact form'), group: 'ui', insertable: true },
  render(p, c) {
    const s = `.sn-${c.id}`;
    c.css(`${s}{display:grid;gap:12px}`);
    c.css(`${s} .sn-contact-field{display:grid;gap:4px}`);
    c.css(`${s} input,${s} textarea{width:100%;min-height:44px;padding-block:8px;padding-inline:12px;font:inherit;color:inherit;background:transparent;border:1px solid color-mix(in srgb,currentColor 25%,transparent);border-radius:var(--hk-radius,8px);box-sizing:border-box}`);
    c.css(`${s} textarea{min-height:8em;resize:vertical}`);
    c.css(`${s} [aria-invalid="true"]{border-color:var(--hk-color-sale,#b42318)}`);
    c.css(`${s} .sn-contact-button{justify-self:start;min-width:44px;min-height:44px;font:inherit;cursor:pointer}`);
    c.css(`${s} .sn-contact-button[disabled]{cursor:not-allowed;opacity:.6}`);
    c.css(`${s} .sn-contact-status{margin:0}`);
    (c.cssOnce ?? c.css)(VISUALLY_HIDDEN_CSS);
    const base = `${safeToken(c.id).replace(/ /g, '-')}-contact`;
    const field = (name: string, label: string, input: string) =>
      `<div class="sn-contact-field"><label for="${escapeAttr(`${base}-${name}`)}">${escapeText(label)}</label>${input}</div>`;
    const input = (name: string, type: string, extra: string) =>
      `<input id="${escapeAttr(`${base}-${name}`)}" type="${type}" name="${name}"${extra}>`;
    const lim = CONTACT_LIMITS;
    const showSubject = p.showSubject !== false;
    const config = JSON.stringify({
      success: pick(p, 'successMessage', c, BUILTIN.success),
      invalid: BUILTIN.invalid[c.locale],
      failed: BUILTIN.failed[c.locale],
      subject: showSubject ? '' : text(p.subject, lim.subject[1]) || BUILTIN.defaultSubject[c.locale],
    });
    const x = passthrough(p, true);
    return `<form class="sn-${c.id} sn-contact${x.cls}"${x.attrs} data-hk-controller="contact" data-hk-config="${escapeAttr(config)}" novalidate>`
      + field('name', BUILTIN.name[c.locale], input('name', 'text', ` required minlength="${lim.name[0]}" maxlength="${lim.name[1]}" autocomplete="name"`))
      + field('email', BUILTIN.email[c.locale], input('email', 'email', ` required maxlength="${lim.email[1]}" autocomplete="email" inputmode="email"`))
      + (p.showPhone === false ? '' : field('phone', BUILTIN.phone[c.locale], input('phone', 'tel', ` maxlength="${lim.phone[1]}" autocomplete="tel" inputmode="tel"`)))
      + (p.showOrder === true ? field('orderNumber', BUILTIN.order[c.locale], input('orderNumber', 'text', ` maxlength="${lim.orderNumber[1]}" autocomplete="off"`)) : '')
      + (showSubject ? field('subject', BUILTIN.subject[c.locale], input('subject', 'text', ` required minlength="${lim.subject[0]}" maxlength="${lim.subject[1]}"`)) : '')
      + field('message', BUILTIN.message[c.locale], `<textarea id="${escapeAttr(`${base}-message`)}" name="message" required minlength="${lim.message[0]}" maxlength="${lim.message[1]}" rows="5"></textarea>`)
      // Spam trap: hidden from people and assistive technology; a bot that fills it is ignored.
      + `<div class="sn-visually-hidden" aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off"></div>`
      + `<button type="submit" class="sn-btn sn-btn-solid sn-contact-button" disabled>${escapeText(pick(p, 'buttonLabel', c, BUILTIN.button))}</button>`
      + `<p class="sn-contact-status" role="status" aria-live="polite" hidden></p>`
      + '</form>';
  },
};
