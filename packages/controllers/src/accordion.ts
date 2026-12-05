import { all, join, listen, readConfig, type Ctl } from './dom';

/**
 * `<details>` already opens and closes with Enter and Space. This adds the single-open rule for
 * browsers that ignore `<details name>`, and Arrow/Home/End movement between the headings.
 */
export const accordion: Ctl = (el) => {
  const cfg = readConfig(el) ?? {};
  const items = () => all(el, 'details.sn-accordion-item').filter((d) => d.closest('.sn-accordion') === el);
  const onToggle = (e: Event) => {
    if (cfg.single !== true) return;
    const d = e.target as HTMLDetailsElement;
    if (!(d instanceof HTMLElement) || d.tagName !== 'DETAILS' || !d.open) return;
    for (const o of items()) if (o !== d && (o as HTMLDetailsElement).open) (o as HTMLDetailsElement).open = false;
  };
  const onKey = (e: KeyboardEvent) => {
    const sum = (e.target as Element | null)?.closest?.('summary');
    if (!sum || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const heads = items().map((d) => d.querySelector<HTMLElement>(':scope > summary')).filter((s): s is HTMLElement => !!s);
    const i = heads.indexOf(sum as HTMLElement);
    if (i < 0) return;
    e.preventDefault();
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? heads.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + heads.length) % heads.length;
    heads[to]!.focus();
  };
  // `toggle` does not bubble, so listen in the capture phase
  el.addEventListener('toggle', onToggle, true);
  return join(() => el.removeEventListener('toggle', onToggle, true), listen(el, 'keydown', onKey));
};
