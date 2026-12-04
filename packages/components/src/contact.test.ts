import { describe, it, expect } from 'vitest';
import { defaultUrl, type TagRenderContext } from '@hekana/sneferu-core';
import { createDefaultRegistry, CONTACT_LIMITS } from './index';

const r = createDefaultRegistry();
const render = (props: Record<string, unknown>, locale: 'ar' | 'en' = 'en') => {
  const css: string[] = [];
  const c: TagRenderContext = { id: 'c1', css: (x) => css.push(x), controller: () => {}, data: {}, locale, dir: locale === 'ar' ? 'rtl' : 'ltr', t: (k) => k, renderChildren: () => '', url: (p) => defaultUrl(p, locale) };
  return { html: r.get('hk-contact-form')!.render(props, c), css: css.join('\n') };
};
const config = (html: string) => JSON.parse(/data-hk-config="([^"]*)"/.exec(html)![1]!.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));

describe('hk-contact-form', () => {
  it('prints a labelled form for the contact controller with the endpoint limits', () => {
    const { html } = render({});
    expect(html).toMatch(/^<form class="sn-c1 sn-contact" data-hk-controller="contact" data-hk-config="[^"]+" novalidate>/);
    for (const [name, label] of [['name', 'Name'], ['email', 'Email address'], ['phone', 'Phone (optional)'], ['subject', 'Subject'], ['message', 'Message']]) {
      expect(html).toContain(`<label for="c1-contact-${name}">${label}</label>`);
      expect(html).toMatch(new RegExp(`id="c1-contact-${name}"[^>]* name="${name}"`));
    }
    expect(html).toContain(`name="name" required minlength="${CONTACT_LIMITS.name[0]}" maxlength="${CONTACT_LIMITS.name[1]}"`);
    expect(html).toContain(`name="message" required minlength="10" maxlength="5000"`);
    expect(html).not.toContain('name="orderNumber"');
    expect(html).toContain('<button type="submit" class="sn-btn sn-btn-solid sn-contact-button" disabled>Send</button>');
    expect(html).toContain('<p class="sn-contact-status" role="status" aria-live="polite" hidden></p>');
  });
  it('hides the spam trap from people and screen readers', () => {
    expect(render({}).html).toContain('<div class="sn-visually-hidden" aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off"></div>');
  });
  it('switches the optional fields and carries a fixed subject when its field is hidden', () => {
    const { html } = render({ showPhone: false, showOrder: true, showSubject: false, subject: 'Wholesale <b>' }, 'ar');
    expect(html).not.toContain('name="phone"');
    expect(html).toContain('<label for="c1-contact-orderNumber">رقم الطلب (اختياري)</label>');
    expect(html).not.toContain('name="subject"');
    expect(config(html)).toMatchObject({ subject: 'Wholesale <b>', invalid: 'راجع الخانات المحددة.' });
    expect(config(render({ showSubject: false }).html).subject).toBe('Message from the contact page');
  });
  it('escapes merchant text', () => {
    const { html } = render({ buttonLabel: '<img src=x onerror=1>', successMessage: '"><script>' });
    expect(html).toContain('&lt;img src=x onerror=1&gt;</button>');
    expect(html).not.toContain('<script>');
    expect(config(html).success).toBe('"><script>');
  });
  it('uses logical properties and 44px controls', () => {
    const { css } = render({});
    expect(css).toContain('min-height:44px');
    expect(css).toContain('padding-inline:12px');
    expect(css).not.toMatch(/(margin|padding)-(left|right)|text-align:(left|right)/);
  });
});
