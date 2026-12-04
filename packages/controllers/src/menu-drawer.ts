import { join, listen, type Ctl } from './dom';
import { modal } from './modal';

/** The hk-menu-drawer button opens its panel as a modal; following a link inside closes it. */
export const menuDrawer: Ctl = (el) => {
  const btn = el.querySelector<HTMLButtonElement>('.sn-menu-toggle');
  const dlg = el.querySelector<HTMLDialogElement>('dialog.sn-menu-panel');
  if (!btn || !dlg) return;
  const m = modal(dlg, { onClose: () => btn.setAttribute('aria-expanded', 'false') });
  return join(
    listen(btn, 'click', () => {
      m.open();
      btn.setAttribute('aria-expanded', 'true');
    }),
    listen(dlg, 'click', (e: Event) => {
      if ((e.target as Element | null)?.closest?.('a[href]')) m.close();
    }),
    () => {
      m.close();
      m.off();
    },
  );
};
