import { all, setHidden, type Ctl } from './dom';

/**
 * Shows the signed-in part of `<hk-customer>` and the first name, after the host says who is
 * signed in. The server HTML is shared and never has this; the name is written with textContent.
 * Without `host.customer`, or when nobody is signed in, the page stays as the server printed it.
 */
export const customer: Ctl = (el, host) => {
  if (typeof host.customer !== 'function') return;
  const inEl = el.querySelector<HTMLElement>('[data-hk-customer-state="in"]');
  const outEl = el.querySelector<HTMLElement>('[data-hk-customer-state="out"]');
  let off = false;
  Promise.resolve()
    .then(() => host.customer!())
    .then((who) => {
      if (off || !who || who.loggedIn !== true) return;
      const first = typeof who.firstName === 'string' ? who.firstName.trim().slice(0, 60) : '';
      for (const n of all(el, '[data-hk-customer-name]')) n.textContent = first || n.getAttribute('data-hk-customer-fallback') || '';
      if (outEl) setHidden(outEl, true);
      if (inEl) setHidden(inEl, false);
    })
    .catch(() => {});
  return () => { off = true; };
};
