import { EVENT_COMPARE_CHANGE, type CartHost, type ProductSummary } from './host';
import { join, listen, mk, readConfig, safeUrl, setHidden, type Ctl } from './dom';
import { idStore, storeKey } from './store';

export const COMPARE_MIN = 2;
export const COMPARE_MAX = 4;

export const compareStore = (host: CartHost) => idStore(storeKey('compare', host.scope));

/** `<hk-compare>`: pick a product for the compare table (2 to 4 products). Hidden until this runs. */
export const compare: Ctl = (el, host) => {
  const id = el.getAttribute('data-hk-product') || '';
  if (!id) return;
  const cfg = readConfig(el) ?? {};
  const max = Math.max(COMPARE_MIN, Math.min(COMPARE_MAX, Number(cfg.max) || COMPARE_MAX));
  const store = compareStore(host);
  const labels = (cfg.labels && typeof cfg.labels === 'object' ? cfg.labels : {}) as Record<string, string>;
  const btn = el.querySelector<HTMLElement>('.sn-compare-toggle');
  if (!btn) return;
  const note = el.querySelector<HTMLElement>('.sn-compare-note');
  const link = el.querySelector<HTMLAnchorElement>('.sn-compare-link');
  const show = () => {
    const ids = store.get();
    const on = ids.includes(id);
    const full = !on && ids.length >= max;
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    el.classList.toggle('sn-active', on);
    el.toggleAttribute('data-hk-full', full);
    const text = on ? labels.remove || '' : labels.add || '';
    const label = el.querySelector('.sn-compare-label');
    if (label && text) label.textContent = text;
    if (note) {
      note.textContent = full ? labels.limit || '' : '';
      setHidden(note, !full);
    }
    if (link) setHidden(link, ids.length < COMPARE_MIN);
  };
  show();
  setHidden(el, false);
  return join(
    store.subscribe(show),
    listen(btn, 'click', (e: Event) => {
      e.preventDefault();
      if (store.has(id)) store.remove(id);
      else if (!store.add(id, max)) show();
      el.dispatchEvent(new CustomEvent(EVENT_COMPARE_CHANGE, { bubbles: true, detail: { productId: id, ids: store.get() } }));
    }),
  );
};

const optionValues = (p: ProductSummary, name: string): string => (p.options ?? []).find((o) => o.name === name)?.values.join(', ') || '—';

/** `<hk-compare-table>`: the picked products side by side. */
export const compareTable: Ctl = (el, host) => {
  const cfg = readConfig(el) ?? {};
  const labels = (cfg.labels && typeof cfg.labels === 'object' ? cfg.labels : {}) as Record<string, string>;
  const hint = el.querySelector<HTMLElement>('.sn-compare-hint');
  const holder = el.querySelector<HTMLElement>('.sn-compare-scroll');
  if (!holder || typeof host.products !== 'function') return;
  const store = compareStore(host);
  let run = 0;
  const cell = (tag: 'th' | 'td', text: string, scope?: string) => {
    const c = mk(tag, undefined, text);
    if (scope) c.setAttribute('scope', scope);
    return c;
  };
  const paint = async (ids: string[]) => {
    const mine = ++run;
    if (ids.length < COMPARE_MIN) {
      holder.replaceChildren();
      setHidden(holder, true);
      if (hint) {
        hint.textContent = ids.length === 0 ? labels.empty || '' : labels.more || '';
        setHidden(hint, false);
      }
      return;
    }
    let list: ProductSummary[] = [];
    try {
      list = await host.products!(ids);
    } catch {
      list = [];
    }
    if (mine !== run) return;
    const byId = new Map(list.map((p) => [p.id, p]));
    const rows = ids.map((i) => byId.get(i)).filter((p): p is ProductSummary => !!p);
    if (rows.length < COMPARE_MIN) {
      holder.replaceChildren();
      setHidden(holder, true);
      if (hint) {
        hint.textContent = labels.more || '';
        setHidden(hint, false);
      }
      return;
    }
    const names: string[] = [];
    for (const p of rows) for (const o of p.options ?? []) if (!names.includes(o.name)) names.push(o.name);
    const table = mk('table', 'sn-compare-grid');
    const cap = mk('caption', 'sn-visually-hidden', labels.caption || '');
    const head = mk('tr');
    head.appendChild(cell('td', ''));
    for (const p of rows) {
      const th = mk('th');
      th.setAttribute('scope', 'col');
      const a = mk('a', 'sn-compare-product');
      const href = safeUrl(p.url);
      if (href) a.href = href;
      const img = safeUrl(p.image ?? '');
      if (img) {
        const im = mk('img');
        im.src = img;
        im.alt = '';
        im.loading = 'lazy';
        a.appendChild(im);
      }
      a.appendChild(mk('span', 'sn-title', p.title));
      const rm = mk('button', 'sn-compare-remove', labels.remove || host.t('remove'));
      rm.type = 'button';
      rm.setAttribute('aria-label', `${labels.remove || host.t('remove')}: ${p.title}`);
      rm.addEventListener('click', () => store.remove(p.id));
      th.append(a, rm);
      head.appendChild(th);
    }
    const body = mk('tbody');
    const row = (label: string, value: (p: ProductSummary) => string) => {
      const tr = mk('tr');
      tr.appendChild(cell('th', label, 'row'));
      for (const p of rows) tr.appendChild(cell('td', value(p)));
      body.appendChild(tr);
    };
    row(labels.price || '', (p) => host.format(p.price));
    row(labels.availability || '', (p) => (p.available ? labels.in_stock || '' : host.t('sold_out')));
    for (const n of names) row(n, (p) => optionValues(p, n));
    if (rows.some((p) => p.description)) row(labels.description || '', (p) => (p.description || '—').slice(0, 160));
    const thead = mk('thead');
    thead.appendChild(head);
    table.append(cap, thead, body);
    holder.replaceChildren(table);
    setHidden(holder, false);
    if (hint) setHidden(hint, true);
  };
  void paint(store.get());
  return store.subscribe((ids) => void paint(ids));
};
