import { join, listen, mk, readConfig, type Ctl } from './dom';

let seq = 0;

/** True when the element reads right to left, so ArrowRight goes to the previous tab. */
const isRtl = (el: Element): boolean => {
  const own = el.closest('[dir]')?.getAttribute('dir');
  if (own === 'rtl' || own === 'ltr') return own === 'rtl';
  try {
    return getComputedStyle(el).direction === 'rtl';
  } catch {
    return false;
  }
};

/**
 * Turns stacked `.sn-tab-panel` sections into a WAI-ARIA tab set: a tablist with roving tabindex,
 * Arrow/Home/End keys (mirrored in RTL) and hidden inactive panels. Without this controller the
 * panels stay stacked, each under its own heading.
 */
export const tabs: Ctl = (el) => {
  const panels = Array.from(el.querySelectorAll<HTMLElement>(':scope > .sn-tab-panels > .sn-tab-panel'));
  if (panels.length === 0) return;
  const cfg = readConfig(el) ?? {};
  const base = el.id || `hk-tabs-${++seq}`;
  const list = mk('div', 'sn-tab-list');
  list.setAttribute('role', 'tablist');
  if (typeof cfg.label === 'string' && cfg.label) list.setAttribute('aria-label', cfg.label);
  const buttons: HTMLButtonElement[] = panels.map((panel, i) => {
    const b = mk('button', 'sn-tab-button', panel.getAttribute('data-hk-label') || String(i + 1));
    b.type = 'button';
    b.id = `${base}-tab-${i}`;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', panel.id || (panel.id = `${base}-panel-${i}`));
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', b.id);
    list.appendChild(b);
    return b;
  });
  el.insertBefore(list, el.firstChild);
  el.setAttribute('data-hk-ready', '');

  let current = -1;
  const select = (i: number, focus = false) => {
    const n = Math.max(0, Math.min(panels.length - 1, i));
    current = n;
    buttons.forEach((b, k) => {
      const on = k === n;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      if (on) panels[k]!.removeAttribute('hidden');
      else panels[k]!.setAttribute('hidden', '');
    });
    if (focus) buttons[n]!.focus();
  };
  const start = Number(cfg.initial);
  select(Number.isInteger(start) && start >= 1 ? start - 1 : 0);

  const onKey = (e: KeyboardEvent) => {
    const i = buttons.indexOf(e.target as HTMLButtonElement);
    if (i < 0) return;
    const rtl = isRtl(el);
    const next = rtl ? 'ArrowLeft' : 'ArrowRight';
    const prev = rtl ? 'ArrowRight' : 'ArrowLeft';
    let to = -1;
    if (e.key === next) to = (i + 1) % buttons.length;
    else if (e.key === prev) to = (i - 1 + buttons.length) % buttons.length;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = buttons.length - 1;
    if (to < 0) return;
    e.preventDefault();
    select(to, true);
  };
  const off = join(
    listen(list, 'keydown', onKey),
    listen(list, 'click', (e: Event) => {
      const i = buttons.indexOf((e.target as Element | null)?.closest?.('button') as HTMLButtonElement);
      if (i >= 0 && i !== current) select(i);
    }),
  );
  return () => {
    off();
    list.remove();
    el.removeAttribute('data-hk-ready');
    for (const p of panels) {
      p.removeAttribute('hidden');
      p.removeAttribute('role');
      p.removeAttribute('aria-labelledby');
    }
  };
};
