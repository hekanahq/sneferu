import { join, listen } from './dom';

const FOCUSABLE = 'a[href],button,input,select,textarea,[tabindex]';

export interface Modal {
  open(): void;
  close(): void;
  isOpen(): boolean;
  /** Removes the listeners; does not close. */
  off(): void;
}

/**
 * Runs a <dialog> as a modal: showModal() where it exists, Tab kept inside, Escape and a click on
 * the backdrop or a [data-hk-close] element close it, and focus goes back to where it was.
 * `onKey` sees every other key while it is open; `onClose` runs after each close.
 */
export function modal(dlg: HTMLDialogElement, hooks: { onKey?: (e: KeyboardEvent) => void; onClose?: () => void } = {}): Modal {
  let prev: HTMLElement | null = null;
  let offDoc: (() => void) | null = null;
  const isOpen = () => dlg.hasAttribute('open');
  const focusables = () =>
    Array.from(dlg.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (f) => !f.hasAttribute('disabled') && f.getAttribute('tabindex') !== '-1' && !f.closest('[hidden]') && f.getAttribute('type') !== 'hidden',
    );
  const onKey = (e: KeyboardEvent) => {
    if (!isOpen()) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      const f = focusables();
      if (!f.length) {
        e.preventDefault();
        return;
      }
      const a = document.activeElement;
      const first = f[0]!;
      const last = f[f.length - 1]!;
      if (e.shiftKey && (a === first || !dlg.contains(a))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (a === last || !dlg.contains(a))) {
        e.preventDefault();
        first.focus();
      }
    } else hooks.onKey?.(e);
  };
  const restore = () => {
    const p = prev;
    prev = null;
    offDoc?.();
    offDoc = null;
    if (p && p.isConnected) p.focus();
    hooks.onClose?.();
  };
  function open() {
    if (isOpen()) return;
    prev = document.activeElement as HTMLElement | null;
    try {
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
    } catch {
      dlg.setAttribute('open', '');
    }
    offDoc = listen(document, 'keydown', onKey);
    (dlg.querySelector<HTMLElement>('[data-hk-close]') || dlg).focus();
  }
  function close() {
    if (!isOpen()) return;
    try {
      if (typeof dlg.close === 'function') dlg.close();
    } catch {
      /* fall through */
    }
    dlg.removeAttribute('open');
    restore();
  }
  const off = join(
    listen(dlg, 'click', (e: Event) => {
      if (e.target === dlg || (e.target as Element | null)?.closest?.('[data-hk-close]')) close();
    }),
    listen(dlg, 'close', () => {
      if (!isOpen() && offDoc) restore();
    }),
    () => {
      offDoc?.();
      offDoc = null;
    },
  );
  return { open, close, isOpen, off };
}
