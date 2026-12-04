// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { startControllers, type ContactMessage } from './index';
import { makeHost } from './test-host';

const CFG = JSON.stringify({ success: 'Sent', invalid: 'Check', failed: 'Failed', subject: '' });
const mount = (cfg = CFG, subject = true) => {
  document.body.innerHTML = `<form data-hk-controller="contact" data-hk-config='${cfg}' novalidate>
    <input name="name"><input name="email"><input name="phone">${subject ? '<input name="subject">' : ''}<textarea name="message"></textarea>
    <div aria-hidden="true"><input name="website"></div><button type="submit" disabled>Send</button><p class="sn-contact-status" hidden></p></form>`;
  const q = <T extends Element>(s: string) => document.querySelector(s) as unknown as T;
  return { form: q<HTMLFormElement>('form'), button: q<HTMLButtonElement>('button'), status: q<HTMLElement>('.sn-contact-status'), f: (n: string) => q<HTMLInputElement>(`[name="${n}"]`) };
};
const fill = (m: ReturnType<typeof mount>, v: Record<string, string>) => { for (const [k, x] of Object.entries(v)) m.f(k).value = x; };
const submit = (f: HTMLFormElement) => f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
const downs: Array<() => void> = [];
const start = (host: Parameters<typeof startControllers>[1]) => void downs.push(startControllers(document.body, host));
afterEach(() => downs.splice(0).forEach((d) => d()));
const tick = () => new Promise((r) => setTimeout(r, 0));
const GOOD = { name: 'Mona', email: 'mona@example.com', phone: '', subject: 'Size question', message: 'Do you have it in 42?' };

describe('contact controller', () => {
  it('sends exactly the endpoint fields, trimmed, without empty optional ones, then clears the form', async () => {
    const { host } = makeHost();
    const sent: ContactMessage[] = [];
    host.sendContactMessage = async (m) => (sent.push(m), { ok: true });
    const m = mount(); start(host);
    expect(m.button.disabled).toBe(false);
    fill(m, { ...GOOD, name: '  Mona ' });
    submit(m.form); await tick();
    expect(sent).toEqual([{ name: 'Mona', email: 'mona@example.com', subject: 'Size question', message: 'Do you have it in 42?' }]);
    expect(m.status.textContent).toBe('Sent');
    expect(m.status.hidden).toBe(false);
    expect(m.f('message').value).toBe('');
  });
  it('marks every invalid field, focuses the first and does not call the host', async () => {
    const { host } = makeHost();
    let calls = 0;
    host.sendContactMessage = async () => (calls++, { ok: true });
    const m = mount(); start(host);
    fill(m, { ...GOOD, email: 'not-an-email', phone: 'call me', message: 'short' });
    submit(m.form); await tick();
    expect(calls).toBe(0);
    expect(m.status.textContent).toBe('Check');
    expect(['email', 'phone', 'message'].map((n) => m.f(n).getAttribute('aria-invalid'))).toEqual(['true', 'true', 'true']);
    expect(m.f('name').hasAttribute('aria-invalid')).toBe(false);
    expect(document.activeElement).toBe(m.f('email'));
  });
  it('uses the configured subject when the theme hides the subject field', async () => {
    const { host } = makeHost();
    const sent: ContactMessage[] = [];
    host.sendContactMessage = async (x) => (sent.push(x), { ok: true });
    const m = mount(JSON.stringify({ success: 'Sent', subject: 'From the contact page' }), false); start(host);
    fill(m, { name: 'Mona', email: 'mona@example.com', message: 'Do you have it in 42?' });
    submit(m.form); await tick();
    expect(sent[0]!.subject).toBe('From the contact page');
  });
  it('drops a submission whose spam trap is filled', async () => {
    const { host } = makeHost();
    let calls = 0;
    host.sendContactMessage = async () => (calls++, { ok: true });
    const m = mount(); start(host);
    fill(m, { ...GOOD, website: 'http://spam' });
    submit(m.form); await tick();
    expect(calls).toBe(0);
    expect(m.status.textContent).toBe('Sent');
  });
  it('shows the host error, or the failure text when the host cannot send', async () => {
    const { host } = makeHost();
    const m = mount(); start(host);
    fill(m, GOOD);
    submit(m.form); await tick();
    expect(m.status.textContent).toBe('Failed');
    host.sendContactMessage = async () => ({ ok: false, message: 'Too many messages' });
    submit(m.form); await tick();
    expect(m.status.textContent).toBe('Too many messages');
    host.sendContactMessage = async () => { throw new Error('network'); };
    submit(m.form); await tick();
    expect(m.status.textContent).toBe('Failed');
    expect(m.button.disabled).toBe(false);
  });
});
