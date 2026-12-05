import type { ProductSummary, SuggestResult } from './host';
import { join, listen, mk, readConfig, safeUrl, setHidden, type Ctl } from './dom';
import { matchRanges, normalizeSearch } from './search-normalize';

type Labels = Record<string, string>;
interface Opt {
  el: HTMLElement;
  href: string;
}

const text = (labels: Labels, k: string) => (typeof labels[k] === 'string' ? labels[k]! : '');
const fill = (s: string, n: number) => s.replace('{n}', String(n));

/** Writes `value` into `el` with the part that matches `query` in <mark>, never as HTML. */
function marked(el: HTMLElement, value: string, query: string) {
  el.replaceChildren();
  let at = 0;
  for (const [a, b] of matchRanges(value, query)) {
    if (a < at) continue;
    if (a > at) el.appendChild(document.createTextNode(value.slice(at, a)));
    el.appendChild(mk('mark', undefined, value.slice(a, b)));
    at = b;
  }
  if (at < value.length) el.appendChild(document.createTextNode(value.slice(at)));
}

/**
 * `<hk-predictive-search>`: a search box that suggests products, collections, pages and
 * queries while typing (`host.suggest`). It is the ARIA combobox/listbox pattern: Down/Up move
 * through the suggestions, Enter follows the highlighted one (or searches), Esc closes. Without
 * JavaScript, or a host that cannot suggest, it is the plain search form.
 */
export const predictiveSearch: Ctl = (el, host) => {
  if (typeof host.suggest !== 'function') return;
  const cfg = readConfig(el) ?? {};
  const labels = (cfg.labels && typeof cfg.labels === 'object' ? cfg.labels : {}) as Labels;
  const minChars = Math.max(1, Math.min(6, Number(cfg.minChars) || 2));
  const form = el.querySelector<HTMLFormElement>('form');
  const input = el.querySelector<HTMLInputElement>('input[name="q"]');
  const panel = el.querySelector<HTMLElement>('.sn-psearch-panel');
  const list = el.querySelector<HTMLElement>('.sn-psearch-list');
  const none = el.querySelector<HTMLElement>('.sn-psearch-empty');
  const status = el.querySelector<HTMLElement>('.sn-psearch-status');
  if (!form || !input || !panel || !list) return;

  const cache = new Map<string, SuggestResult | null>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let ctl: AbortController | null = null;
  let opts: Opt[] = [];
  let active = -1;
  let seq = 0;
  let current = '';

  const say = (s: string) => {
    if (status) status.textContent = s;
  };
  const setActive = (i: number) => {
    active = i < 0 || i >= opts.length ? -1 : i;
    opts.forEach((o, k) => o.el.setAttribute('aria-selected', k === active ? 'true' : 'false'));
    if (active >= 0) {
      input.setAttribute('aria-activedescendant', opts[active]!.el.id);
      opts[active]!.el.scrollIntoView?.({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  };
  const close = () => {
    setHidden(panel, true);
    input.setAttribute('aria-expanded', 'false');
    setActive(-1);
  };
  const open = () => {
    setHidden(panel, false);
    input.setAttribute('aria-expanded', 'true');
  };
  const searchUrl = (q: string) => {
    const base = form.getAttribute('action') || '/search';
    return `${base}${base.includes('?') ? '&' : '?'}q=${encodeURIComponent(q)}`;
  };

  const option = (id: string, href: string, build: (a: HTMLAnchorElement) => void): HTMLElement => {
    const li = mk('div', 'sn-psearch-option');
    li.id = id;
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', 'false');
    const a = mk('a', 'sn-psearch-link');
    a.href = safeUrl(href) ?? '#';
    a.tabIndex = -1;
    build(a);
    li.appendChild(a);
    opts.push({ el: li, href: a.href });
    return li;
  };
  const group = (title: string, id: string): HTMLElement => {
    const g = mk('div', 'sn-psearch-group');
    g.setAttribute('role', 'group');
    g.setAttribute('aria-labelledby', id);
    const h = mk('div', 'sn-psearch-heading', title);
    h.id = id;
    g.appendChild(h);
    return g;
  };

  const render = (res: SuggestResult, q: string) => {
    opts = [];
    const base = `${el.id || 'hk-ps'}-${++seq}`;
    const frag = document.createDocumentFragment();
    const productCard = (p: ProductSummary, i: number) =>
      option(`${base}-p${i}`, p.url, (a) => {
        const img = safeUrl(p.image ?? '');
        if (img) {
          const im = mk('img', 'sn-psearch-image');
          im.src = img;
          im.alt = '';
          im.loading = 'lazy';
          a.appendChild(im);
        }
        const t = mk('span', 'sn-psearch-title');
        marked(t, p.title, q);
        const pr = mk('span', 'sn-psearch-price', host.format(p.price));
        a.append(t, pr);
        if (!p.available) a.appendChild(mk('span', 'sn-psearch-sold', host.t('sold_out')));
      });
    const linkOpt = (kind: string, l: { title: string; url: string }, i: number) =>
      option(`${base}-${kind}${i}`, l.url, (a) => marked(a.appendChild(mk('span', 'sn-psearch-title')), l.title, q));
    const add = (key: string, title: string, items: HTMLElement[]) => {
      if (items.length === 0) return;
      const g = group(title, `${base}-${key}`);
      for (const it of items) g.appendChild(it);
      frag.appendChild(g);
    };
    add('q', text(labels, 'queries'), res.queries.slice(0, 5).map((s, i) => option(`${base}-s${i}`, searchUrl(s), (a) => marked(a.appendChild(mk('span', 'sn-psearch-title')), s, q))));
    add('p', text(labels, 'products'), res.products.map(productCard));
    add('c', text(labels, 'collections'), res.collections.map((l, i) => linkOpt('c', l, i)));
    add('g', text(labels, 'pages'), res.pages.map((l, i) => linkOpt('g', l, i)));
    const total = res.products.length + res.collections.length + res.pages.length + res.queries.length;
    if (none) setHidden(none, total > 0);
    setHidden(list, total === 0);
    if (total === 0) say(text(labels, 'none'));
    else {
      const all = option(`${base}-all`, searchUrl(q), (a) => a.appendChild(mk('span', 'sn-psearch-title', text(labels, 'see_all').replace('{q}', q))));
      all.classList.add('sn-psearch-all');
      frag.appendChild(all);
      say(fill(text(labels, 'count'), res.products.length + res.collections.length + res.pages.length));
    }
    list.replaceChildren(frag);
    setActive(-1);
    open();
  };

  const run = (raw: string) => {
    const q = raw.trim();
    const key = normalizeSearch(q);
    current = key;
    if (key.length < minChars) {
      ctl?.abort();
      close();
      say('');
      return;
    }
    const hit = cache.get(key);
    if (hit !== undefined) {
      if (hit) render(hit, q);
      else close();
      return;
    }
    ctl?.abort();
    ctl = new AbortController();
    const mine = ctl;
    host
      .suggest!(q, mine.signal)
      .then((res) => {
        if (mine.signal.aborted || current !== key) return;
        cache.set(key, res);
        if (res) render(res, q);
        else close();
      })
      .catch(() => {
        if (!mine.signal.aborted && current === key) close();
      });
  };

  const onInput = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => run(input.value), 180);
  };
  const onKey = (e: KeyboardEvent) => {
    const shown = !panel.hasAttribute('hidden');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!shown) {
        if (input.value.trim().length >= minChars) run(input.value);
        return;
      }
      e.preventDefault();
      const n = opts.length;
      setActive(active < 0 ? (e.key === 'ArrowDown' ? 0 : n - 1) : (active + (e.key === 'ArrowDown' ? 1 : -1) + n) % n);
    } else if (e.key === 'Enter') {
      const o = active >= 0 ? opts[active] : undefined;
      if (shown && o) {
        e.preventDefault();
        window.location.assign(o.href);
      }
    } else if (e.key === 'Escape') {
      if (shown) {
        e.preventDefault();
        close();
      }
    } else if (e.key === 'Tab') close();
  };
  const onDoc = (e: Event) => {
    if (!el.contains(e.target as Node)) close();
  };
  return join(
    listen(input, 'input', onInput),
    listen(input, 'keydown', onKey),
    listen(input, 'focus', () => {
      if (opts.length > 0 && normalizeSearch(input.value).length >= minChars) open();
    }),
    listen(document, 'click', onDoc),
    listen(form, 'submit', () => {
      ctl?.abort();
      close();
    }),
    () => {
      if (timer !== undefined) clearTimeout(timer);
      ctl?.abort();
      close();
    },
  );
};

