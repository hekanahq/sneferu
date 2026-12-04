import { listen, mk, readConfig, setHidden, type Ctl } from './dom';
import type { ContactMessage } from './host';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[+\d][\d\s()-]*$/;
// The same limits as Hekana's store contact endpoint (CONTACT_LIMITS in @hekana/sneferu-components).
const LIMITS: Record<keyof ContactMessage, readonly [number, number]> = {
  name: [2, 100], email: [3, 255], phone: [0, 30], orderNumber: [0, 64], subject: [3, 200], message: [10, 5000],
};
const FIELDS = Object.keys(LIMITS) as (keyof ContactMessage)[];

export const contact: Ctl = (el, host) => {
  const form = el as HTMLFormElement;
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!button) return;
  let status = form.querySelector<HTMLElement>('.sn-contact-status');
  if (!status) {
    status = mk('p', 'sn-contact-status');
    status.setAttribute('role', 'status');
    form.appendChild(status);
  }
  const out = status;
  const cfg = readConfig(el) ?? {};
  const say = (msg: string) => { out.textContent = msg; setHidden(out, msg === ''); };
  const field = (name: string) => form.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`);
  let busy = false;
  button.disabled = false;

  const onSubmit = (e: Event) => {
    e.preventDefault();
    if (busy) return;
    // A filled spam trap: pretend it worked and send nothing.
    if ((field('website')?.value ?? '') !== '') { form.reset(); say(String(cfg.success ?? '')); return; }
    const msg: Partial<Record<keyof ContactMessage, string>> = {};
    const bad: HTMLElement[] = [];
    for (const name of FIELDS) {
      const input = field(name);
      const value = input ? input.value.trim() : name === 'subject' ? String(cfg.subject ?? '').trim() : '';
      const [min, max] = LIMITS[name];
      const required = min > 0;
      const ok = (value === '' && !required)
        || (value.length >= min && value.length <= max
          && (name !== 'email' || EMAIL.test(value))
          && (name !== 'phone' || PHONE.test(value)));
      if (input) {
        if (ok) input.removeAttribute('aria-invalid'); else input.setAttribute('aria-invalid', 'true');
      }
      if (!ok) { if (input) bad.push(input); else bad.push(button); continue; }
      if (value !== '') msg[name] = value;
    }
    if (bad.length > 0) { say(String(cfg.invalid ?? '')); bad[0]!.focus(); return; }
    if (typeof host.sendContactMessage !== 'function') { say(String(cfg.failed ?? '')); return; }
    busy = true;
    button.disabled = true;
    say('');
    host
      .sendContactMessage(msg as ContactMessage)
      .then((r) => {
        if (r.ok) { form.reset(); say(String(cfg.success ?? '')); } else { say(r.message || String(cfg.failed ?? '')); }
      })
      .catch(() => say(String(cfg.failed ?? '')))
      .finally(() => { busy = false; button.disabled = false; });
  };
  return listen(form, 'submit', onSubmit);
};
