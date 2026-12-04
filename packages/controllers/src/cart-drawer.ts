import { EVENT_CART_ADDED } from './host';
import { listen, join, readConfig, type Ctl } from './dom';
import { modal } from './modal';

export const cartDrawer: Ctl = (el, _host, root) => {
  const c = readConfig(el);
  if (!c) return;
  const m = modal(el as HTMLDialogElement);
  return join(
    listen(root as unknown as EventTarget, 'click', (e: Event) => {
      const o = (e.target as Element | null)?.closest?.('[data-hk-open="cart-drawer"]');
      if (!o) return;
      e.preventDefault();
      m.open();
    }),
    listen(root as unknown as EventTarget, EVENT_CART_ADDED, () => {
      if (c.openOnAdd !== false) m.open();
    }),
    m.off,
  );
};
