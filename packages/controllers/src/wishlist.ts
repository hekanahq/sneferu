import { EVENT_WISHLIST_CHANGE, type CartHost, type ProductSummary } from './host';
import { join, listen, mk, readConfig, safeUrl, setHidden, type Ctl } from './dom';
import { idStore, storeKey } from './store';

export const wishlistStore = (host: CartHost) => idStore(storeKey('wishlist', host.scope));

const synced = new WeakMap<object, Promise<void>>();

/**
 * Guests keep the list in `localStorage`. For a signed-in customer (`host.wishlist.load()` resolves
 * a list instead of `null`) the browser list is merged into the account once, then both are kept
 * in step. Failures never break the page: the local list stays the one the shopper sees.
 */
export function syncWishlist(host: CartHost): Promise<void> {
  const remote = host.wishlist;
  if (!remote) return Promise.resolve();
  const have = synced.get(remote);
  if (have) return have;
  const store = wishlistStore(host);
  const p = (async () => {
    try {
      const account = await remote.load();
      if (account === null) return;
      const local = store.get();
      const merged = local.length > 0 ? await remote.merge(local) : account;
      store.set(Array.from(new Set([...(merged ?? account), ...account])));
    } catch {
      /* stay on the local list */
    }
  })();
  synced.set(remote, p);
  return p;
}

/** Add or remove one product in the browser list and, for a signed-in customer, in the account. */
export function toggleWishlist(host: CartHost, id: string): boolean {
  const store = wishlistStore(host);
  const on = !store.has(id);
  if (on) store.add(id);
  else store.remove(id);
  const remote = host.wishlist;
  if (remote) {
    const run = on ? remote.add(id) : remote.remove(id);
    run.catch(() => {
      /* the browser copy already changed */
    });
  }
  return on;
}

/** `<hk-wishlist>`: the heart toggle on a product. The button stays hidden until this runs. */
export const wishlist: Ctl = (el, host) => {
  const id = el.getAttribute('data-hk-product') || '';
  if (!id) return;
  const cfg = readConfig(el) ?? {};
  const store = wishlistStore(host);
  const add = typeof cfg.add === 'string' ? cfg.add : '';
  const remove = typeof cfg.remove === 'string' ? cfg.remove : add;
  const show = () => {
    const on = store.has(id);
    el.setAttribute('aria-pressed', on ? 'true' : 'false');
    el.classList.toggle('sn-active', on);
    const text = on ? remove : add;
    if (text) el.setAttribute('aria-label', text);
    const label = el.querySelector('.sn-wishlist-label');
    if (label) label.textContent = text;
  };
  show();
  setHidden(el, false);
  const off = join(
    store.subscribe(show),
    listen(el, 'click', (e: Event) => {
      e.preventDefault();
      const on = toggleWishlist(host, id);
      show();
      el.dispatchEvent(new CustomEvent(EVENT_WISHLIST_CHANGE, { bubbles: true, detail: { productId: id, saved: on } }));
    }),
  );
  void syncWishlist(host);
  return off;
};

/** `<hk-wishlist-page>`: the saved products, loaded through `host.products`. */
export const wishlistPage: Ctl = (el, host) => {
  const cfg = readConfig(el) ?? {};
  const labels = (cfg.labels && typeof cfg.labels === 'object' ? cfg.labels : {}) as Record<string, string>;
  const empty = el.querySelector<HTMLElement>('.sn-wishlist-empty');
  const grid = el.querySelector<HTMLElement>('.sn-wishlist-grid');
  if (!grid || typeof host.products !== 'function') return;
  const store = wishlistStore(host);
  let run = 0;
  const paint = async (ids: string[]) => {
    const mine = ++run;
    if (ids.length === 0) {
      grid.replaceChildren();
      setHidden(grid, true);
      if (empty) setHidden(empty, false);
      return;
    }
    let list: ProductSummary[];
    try {
      list = await host.products!(ids);
    } catch {
      list = [];
    }
    if (mine !== run) return;
    const byId = new Map(list.map((p) => [p.id, p]));
    const rows = ids.map((i) => byId.get(i)).filter((p): p is NonNullable<typeof p> => !!p);
    grid.replaceChildren(
      ...rows.map((p) => {
        const li = mk('li', 'sn-wishlist-item');
        const a = mk('a', 'sn-wishlist-link');
        const href = safeUrl(p.url);
        if (href) a.href = href;
        const img = safeUrl(p.image ?? '');
        if (img) {
          const im = mk('img', 'sn-wishlist-image');
          im.src = img;
          im.alt = '';
          im.loading = 'lazy';
          a.appendChild(im);
        }
        a.appendChild(mk('span', 'sn-title', p.title));
        const price = mk('span', 'sn-price');
        price.appendChild(mk('span', 'sn-now', host.format(p.price)));
        a.appendChild(price);
        const rm = mk('button', 'sn-wishlist-remove', labels.remove || host.t('remove'));
        rm.type = 'button';
        rm.setAttribute('aria-label', `${labels.remove || host.t('remove')}: ${p.title}`);
        rm.addEventListener('click', () => toggleWishlist(host, p.id));
        li.append(a, rm);
        if (!p.available) a.appendChild(mk('span', 'sn-wishlist-sold', host.t('sold_out')));
        return li;
      }),
    );
    setHidden(grid, rows.length === 0);
    if (empty) setHidden(empty, rows.length > 0);
  };
  void syncWishlist(host);
  void paint(store.get());
  return store.subscribe((ids) => void paint(ids));
};
