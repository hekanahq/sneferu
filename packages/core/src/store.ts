import { safeUrl } from './escape';

type Locale = 'ar' | 'en';

/** The payment methods a store can accept, in the order `hk-payment-icons` prints them after cash on delivery. */
export const PAYMENT_METHODS: Readonly<Record<string, { ar: string; en: string }>> = Object.freeze({
  cod: { ar: 'الدفع عند الاستلام', en: 'Cash on delivery' },
  card: { ar: 'بطاقة بنكية', en: 'Bank card' },
  vodafone_cash: { ar: 'فودافون كاش', en: 'Vodafone Cash' },
  orange_cash: { ar: 'أورنج كاش', en: 'Orange Cash' },
  etisalat_cash: { ar: 'اتصالات كاش', en: 'Etisalat Cash' },
  we_pay: { ar: 'وي باي', en: 'WE Pay' },
  wallet: { ar: 'محفظة إلكترونية', en: 'Mobile wallet' },
  fawry: { ar: 'فوري', en: 'Fawry' },
  instapay: { ar: 'إنستاباي', en: 'InstaPay' },
  bank_installment: { ar: 'تقسيط بنكي', en: 'Bank installments' },
  bank_transfer: { ar: 'تحويل بنكي', en: 'Bank transfer' },
});

export interface ThemePaymentMethod { id: string; label: string }
export interface ThemeStoreSocial { network: string; url: string }
export interface ThemeStorePolicy { handle: string; title: string; url: string }

/** What a template can read from `store`. The host fills the raw fields; the runtime adds the `*_url` links. */
export interface ThemeStore {
  name: string;
  logo?: unknown;
  currency?: string;
  url?: string;
  email?: string;
  email_url?: string;
  phone?: string;
  phone_url?: string;
  whatsapp?: string;
  whatsapp_url?: string;
  address?: string;
  social: ThemeStoreSocial[];
  policies: ThemeStorePolicy[];
  payment_methods: ThemePaymentMethod[];
  [key: string]: unknown;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, max) : '');
const EMAIL = /^[^\s@<>"'()]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
const NETWORK = /^[a-z][a-z0-9_-]{0,31}$/;
const HANDLE = /^[a-z0-9][a-z0-9_-]{0,63}$/;

/** `01012345678` or `+20 10 1234 5678` to the tel: link; '' when it is not a phone number. */
export function phoneHref(raw: unknown): string {
  const s = text(raw, 40);
  const digits = s.replace(/\D/g, '');
  if (!/^[0-9 +()\-.]+$/.test(s) || digits.length < 7 || digits.length > 15) return '';
  return `tel:${s.startsWith('+') ? '+' : ''}${digits}`;
}

/** WhatsApp number to `https://wa.me/<digits>`; an Egyptian `01XXXXXXXXX` gets the 20 country code. '' when invalid. */
export function whatsappHref(raw: unknown): string {
  const s = text(raw, 40);
  if (!/^[0-9 +()\-.]+$/.test(s)) return '';
  let digits = s.replace(/\D/g, '');
  if (/^01\d{9}$/.test(digits)) digits = `20${digits.slice(1)}`;
  else if (digits.startsWith('00')) digits = digits.slice(2);
  return digits.length >= 8 && digits.length <= 15 ? `https://wa.me/${digits}` : '';
}

const webUrl = (raw: unknown): string => {
  const u = typeof raw === 'string' ? safeUrl(raw) : '#';
  return u.startsWith('https://') ? u : '';
};
const siteUrl = (raw: unknown): string => {
  const u = typeof raw === 'string' ? safeUrl(raw) : '#';
  return u.startsWith('https://') || (u.startsWith('/') && !u.startsWith('//')) ? u : '';
};

/** The enabled methods as `{ id, label }`, cash on delivery first, labels in `locale`. Unknown ids need a label from the host. */
export function paymentMethods(raw: unknown, locale: Locale): ThemePaymentMethod[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: ThemePaymentMethod[] = [];
  for (const m of raw.slice(0, 24)) {
    const id = text(isObj(m) ? m.id : m, 40).toLowerCase();
    if (!/^[a-z][a-z0-9_]*$/.test(id) || seen.has(id)) continue;
    const known = Object.hasOwn(PAYMENT_METHODS, id) ? PAYMENT_METHODS[id]![locale] : '';
    const label = known || (isObj(m) ? text(m.label, 60) : '');
    if (!label) continue;
    seen.add(id);
    out.push({ id, label });
  }
  const at = out.findIndex((m) => m.id === 'cod');
  if (at > 0) out.unshift(out.splice(at, 1)[0]!);
  return out;
}

/**
 * The `store` object a template sees. Contact links are built here, not by the host or the theme:
 * every URL passed safeUrl, `phone_url` is a tel: link, `whatsapp_url` a wa.me link, `email_url` a mailto: link.
 * Missing parts are '' or empty lists, never undefined, so `{% if store.phone %}` and `{% for %}` just work.
 */
export function normalizeStore(store: Record<string, unknown> | undefined, locale: Locale): ThemeStore {
  const s = isObj(store) ? store : {};
  const email = EMAIL.test(text(s.email, 254)) ? text(s.email, 254) : '';
  const phone = phoneHref(s.phone) ? text(s.phone, 40) : '';
  const wa = whatsappHref(s.whatsapp) ? text(s.whatsapp, 40) : '';
  const social: ThemeStoreSocial[] = [];
  if (Array.isArray(s.social)) {
    for (const x of s.social.slice(0, 12)) {
      if (!isObj(x)) continue;
      const network = text(x.network, 32).toLowerCase();
      const url = webUrl(x.url);
      if (NETWORK.test(network) && url) social.push({ network, url });
    }
  }
  const policies: ThemeStorePolicy[] = [];
  if (Array.isArray(s.policies)) {
    for (const x of s.policies.slice(0, 12)) {
      if (!isObj(x)) continue;
      const handle = text(x.handle, 64).toLowerCase();
      const title = text(x.title, 120);
      const url = siteUrl(x.url);
      if (HANDLE.test(handle) && title && url) policies.push({ handle, title, url });
    }
  }
  return {
    ...s,
    name: typeof s.name === 'string' ? s.name : '',
    email,
    email_url: email ? `mailto:${email}` : '',
    phone,
    phone_url: phone ? phoneHref(phone) : '',
    whatsapp: wa,
    whatsapp_url: wa ? whatsappHref(wa) : '',
    address: text(s.address, 300),
    social,
    policies,
    payment_methods: paymentMethods(s.payment_methods, locale),
  };
}
