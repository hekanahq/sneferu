import { join, listen, type Ctl } from './dom';
import { modal } from './modal';

/**
 * `<hk-modal>`: a labelled dialog opened by its own trigger or by any `<a href="#id">` on the page.
 * Focus is trapped and returns to the opener, Esc closes. Without this controller the same markup
 * opens through the URL fragment (CSS `:target`), so the content stays reachable.
 */
export const modalDialog: Ctl = (el, _host, root) => {
  const dlg = el.querySelector<HTMLDialogElement>('dialog.sn-modal-panel');
  if (!dlg || !dlg.id) return;
  const trigger = el.querySelector<HTMLElement>('.sn-modal-trigger');
  const m = modal(dlg, { onClose: () => trigger?.setAttribute('aria-expanded', 'false') });
  const open = () => {
    m.open();
    trigger?.setAttribute('aria-expanded', 'true');
  };
  const hash = `#${dlg.id}`;
  const clearHash = () => {
    if (location.hash === hash) {
      try {
        history.replaceState(null, '', location.pathname + location.search);
      } catch {
        /* keep the fragment */
      }
    }
  };
  const onClick = (e: Event) => {
    const t = e.target as Element | null;
    const a = t?.closest?.('a[href]');
    if (a && a.getAttribute('href') === hash && !(e as MouseEvent).defaultPrevented) {
      e.preventDefault();
      open();
      return;
    }
    // the close link points at "#", the helper closes the dialog
    if (a && el.contains(a) && a.hasAttribute('data-hk-close')) e.preventDefault();
  };
  const scope = (root as ParentNode & EventTarget).addEventListener ? (root as unknown as EventTarget) : document;
  const off = join(listen(scope, 'click', onClick), listen(el, 'click', onClick));
  if (location.hash === hash) {
    clearHash();
    open();
  }
  return () => {
    m.close();
    m.off();
    off();
  };
};
