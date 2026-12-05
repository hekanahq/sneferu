import { EVENT_CART_ADDED, EVENT_VARIANT_CHANGE } from './host';
import { join, listen, readConfig, setHidden, type Ctl } from './dom';

/** Where a storefront puts its cookie or consent bar; the sticky bar sits above whichever is on screen. */
export const CONSENT_SELECTOR = '[data-hk-consent],[data-cookie-banner],[data-consent-banner],#cookie-banner,#cookie-consent,.cookie-banner,.cookie-consent';

const visible = (e: Element): boolean => {
  if (!(e instanceof HTMLElement) || e.hidden) return false;
  try {
    const s = getComputedStyle(e);
    return s.display !== 'none' && s.visibility !== 'hidden';
  } catch {
    return true;
  }
};

/**
 * `<hk-sticky-atc>`: a bar with the product's name, price and an add button that appears once the
 * main add-to-cart form has scrolled out of view. The button submits the main form, so the chosen
 * variant and quantity are the ones in it. It stays hidden when there is no such form.
 */
export const stickyAtc: Ctl = (el, host, root) => {
  const cfg = readConfig(el) ?? {};
  const productId = typeof cfg.productId === 'string' ? cfg.productId : '';
  const forms = Array.from((root as ParentNode).querySelectorAll<HTMLFormElement>('form[data-hk-controller="add-to-cart"]'));
  const form = forms.find((f) => !el.contains(f) && (!productId || f.getAttribute('data-hk-product') === productId));
  const button = el.querySelector<HTMLButtonElement>('.sn-sticky-button');
  if (!form || !button) return;
  const main = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  const priceEl = el.querySelector<HTMLElement>('.sn-sticky-price .sn-now');
  const label = button.getAttribute('data-hk-label') || button.textContent || '';
  const soldOut = button.getAttribute('data-hk-soldout') || label;
  let past = false;
  let flash: ReturnType<typeof setTimeout> | undefined;

  const syncButton = () => {
    const off = !main || main.disabled;
    button.disabled = off;
    if (flash === undefined) button.textContent = off ? soldOut : label;
  };
  const place = () => {
    let bottom = 0;
    for (const c of Array.from(document.querySelectorAll(CONSENT_SELECTOR))) {
      if (!visible(c)) continue;
      const r = (c as HTMLElement).getBoundingClientRect();
      if (r.height > 0 && r.bottom >= (window.innerHeight || 0) - 2) bottom = Math.max(bottom, Math.round(window.innerHeight - r.top));
    }
    el.style.setProperty('--hk-sticky-offset', `${Math.max(0, bottom)}px`);
  };
  const show = (on: boolean) => {
    setHidden(el, !on);
    if (on) place();
  };

  let io: IntersectionObserver | undefined;
  if (typeof IntersectionObserver === 'function') {
    io = new IntersectionObserver((entries) => {
      const e = entries[entries.length - 1];
      if (!e) return;
      past = !e.isIntersecting && e.boundingClientRect.bottom < 0;
      show(past);
    });
    io.observe(form);
  }
  const onVariant = (e: Event) => {
    const v = (e as CustomEvent).detail?.variant;
    if (v && typeof v.price === 'number' && priceEl) priceEl.textContent = host.format(v.price);
    // the picker updates the main button in the same turn; read it after
    queueMicrotask(syncButton);
  };
  const onAdded = () => {
    button.textContent = host.t('added');
    if (flash !== undefined) clearTimeout(flash);
    flash = setTimeout(() => {
      flash = undefined;
      syncButton();
    }, 2000);
  };
  const mo = typeof MutationObserver === 'function' && main ? new MutationObserver(syncButton) : undefined;
  mo?.observe(main!, { attributes: true, attributeFilter: ['disabled'] });
  const consent = typeof MutationObserver === 'function' ? new MutationObserver((recs) => past && recs.some((r) => !el.contains(r.target)) && place()) : undefined;
  consent?.observe(document.body, { attributes: true, childList: true, subtree: true, attributeFilter: ['hidden', 'class', 'style'] });
  syncButton();

  return join(
    listen(button, 'click', () => {
      if (!button.disabled && main && !main.disabled) main.click();
    }),
    listen(root as unknown as EventTarget, EVENT_VARIANT_CHANGE, onVariant),
    listen(form, EVENT_CART_ADDED, onAdded),
    listen(window, 'resize', () => past && place()),
    () => {
      io?.disconnect();
      mo?.disconnect();
      consent?.disconnect();
      if (flash !== undefined) clearTimeout(flash);
    },
  );
};
