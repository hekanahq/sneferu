import { EVENT_CART_ADDED, type CartHost, type QuickViewProduct, type QuickViewVariant } from './host';
import { join, listen, mk, readConfig, safeUrl, setHidden, type Ctl } from './dom';
import { modal } from './modal';

type Labels = Record<string, string>;

const pick = (labels: Labels, k: string, fallback: string) => (typeof labels[k] === 'string' && labels[k] ? labels[k]! : fallback);

/** The variant whose options equal the chosen ones, else the first available one. */
export function variantFor(p: QuickViewProduct, chosen: string[]): QuickViewVariant | undefined {
  if (p.variants.length === 0) return undefined;
  const exact = p.variants.find((v) => v.options.length === chosen.length && v.options.every((o, i) => o === chosen[i]));
  return exact;
}

function build(p: QuickViewProduct, host: CartHost, labels: Labels, onAdded: () => void): HTMLElement {
  const wrap = mk('div', 'sn-qv-content');
  const media = mk('div', 'sn-qv-media');
  const main = mk('img', 'sn-qv-image');
  main.alt = '';
  main.decoding = 'async';
  const images = p.images.filter((i) => safeUrl(i.url));
  const setImage = (url: string | null | undefined, alt?: string) => {
    const u = safeUrl(url ?? '');
    if (u) {
      main.src = u;
      main.alt = alt || p.title;
      main.hidden = false;
    } else main.hidden = true;
  };
  setImage(images[0]?.url ?? p.image, images[0]?.alt);
  media.appendChild(main);
  if (images.length > 1) {
    const thumbs = mk('div', 'sn-qv-thumbs');
    images.slice(0, 8).forEach((im, i) => {
      const b = mk('button', 'sn-qv-thumb');
      b.type = 'button';
      b.setAttribute('aria-label', `${pick(labels, 'image', 'Image')} ${i + 1}`);
      const t = mk('img');
      t.alt = '';
      t.src = safeUrl(im.url)!;
      b.appendChild(t);
      b.addEventListener('click', () => setImage(im.url, im.alt));
      thumbs.appendChild(b);
    });
    media.appendChild(thumbs);
  }
  const info = mk('div', 'sn-qv-info');
  const title = mk('h2', 'sn-qv-title', p.title);
  const price = mk('p', 'sn-qv-price');
  const now = mk('span', 'sn-now');
  const was = mk('s', 'sn-was');
  price.append(now, ' ', was);
  info.append(title, price);
  if (p.description) info.appendChild(mk('p', 'sn-qv-description', p.description.slice(0, 400)));

  const chosen: string[] = p.options.map((o, i) => (p.variants.find((v) => v.available)?.options[i] ?? o.values[0] ?? ''));
  const msg = mk('p', 'sn-qv-message');
  msg.setAttribute('role', 'status');
  msg.setAttribute('aria-live', 'polite');
  msg.hidden = true;
  const add = mk('button', 'sn-btn sn-btn-solid sn-qv-add', pick(labels, 'add_to_cart', host.t('add_to_cart')));
  add.type = 'button';
  let pending = false;
  const current = () => (p.hasVariants ? variantFor(p, chosen) : p.variants[0]);
  const refresh = () => {
    const v = current();
    const amount = v ? v.price : p.price;
    const cmp = v ? v.compareAt : p.compareAt;
    now.textContent = host.format(amount);
    if (typeof cmp === 'number' && cmp > amount) {
      was.textContent = host.format(cmp);
      was.hidden = false;
    } else was.hidden = true;
    const ok = (v ? v.available : p.available) && (!p.hasVariants || !!v);
    add.disabled = pending || !ok;
    add.textContent = ok ? pick(labels, 'add_to_cart', host.t('add_to_cart')) : p.hasVariants && !v ? pick(labels, 'unavailable', host.t('sold_out')) : host.t('sold_out');
    if (v?.image) setImage(v.image);
  };
  p.options.forEach((o, i) => {
    const row = mk('label', 'sn-qv-option');
    row.appendChild(mk('span', 'sn-qv-option-name', o.name));
    const sel = mk('select', 'sn-qv-select');
    for (const val of o.values) {
      const opt = mk('option', undefined, val);
      opt.value = val;
      if (val === chosen[i]) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.addEventListener('change', () => {
      chosen[i] = sel.value;
      refresh();
    });
    row.appendChild(sel);
    info.appendChild(row);
  });
  add.addEventListener('click', async () => {
    const v = current();
    if (pending || add.disabled) return;
    pending = true;
    refresh();
    try {
      const qty = Math.max(1, Number(p.minQuantity) || 1);
      const r = await host.add({ productId: p.id, variantId: v?.id, quantity: qty });
      msg.textContent = r && r.ok ? host.t('added') : (r && r.message) || host.t('add_failed');
      msg.hidden = false;
      if (r && r.ok) onAdded();
    } catch {
      msg.textContent = host.t('add_failed');
      msg.hidden = false;
    } finally {
      pending = false;
      refresh();
    }
  });
  info.append(add, msg);
  const url = safeUrl(p.url);
  if (url) {
    const more = mk('a', 'sn-qv-link', pick(labels, 'view_details', 'View full details'));
    more.href = url;
    info.appendChild(more);
  }
  refresh();
  wrap.append(media, info);
  return wrap;
}

/**
 * `<hk-quick-view>`: the link to the product page opens a dialog with the product instead, loaded
 * through `host.quickView(handle)`, with variant choice and add to cart. Without JS (or a host
 * that cannot load it) the link goes to the product page.
 */
export const quickView: Ctl = (el, host) => {
  if (typeof host.quickView !== 'function') return;
  const cfg = readConfig(el) ?? {};
  const handle = typeof cfg.handle === 'string' ? cfg.handle : '';
  const labels = (cfg.labels && typeof cfg.labels === 'object' ? cfg.labels : {}) as Labels;
  if (!handle) return;
  let dlg: HTMLDialogElement | null = null;
  let m: ReturnType<typeof modal> | null = null;
  let token = 0;
  const body = () => dlg!.querySelector<HTMLElement>('.sn-qv-body')!;
  const ensure = () => {
    if (dlg) return;
    dlg = document.createElement('dialog');
    dlg.className = 'sn-qv-panel';
    dlg.setAttribute('aria-label', typeof cfg.title === 'string' && cfg.title ? cfg.title : pick(labels, 'quick_view', 'Quick view'));
    const close = mk('button', 'sn-qv-close');
    close.type = 'button';
    close.setAttribute('data-hk-close', '');
    close.setAttribute('aria-label', host.t('close'));
    close.textContent = '×';
    dlg.append(close, mk('div', 'sn-qv-body'));
    el.appendChild(dlg);
    m = modal(dlg);
  };
  const status = (text: string, link = true) => {
    const b = body();
    b.replaceChildren();
    const p = mk('p', 'sn-qv-status', text);
    p.setAttribute('role', 'status');
    b.appendChild(p);
    const url = safeUrl(String(cfg.url ?? ''));
    if (link && url) {
      const a = mk('a', 'sn-qv-link', pick(labels, 'view_details', 'View full details'));
      a.href = url;
      b.appendChild(a);
    }
  };
  const onClick = (e: Event) => {
    const me = e as MouseEvent;
    if (me.defaultPrevented || me.button > 0 || me.metaKey || me.ctrlKey || me.shiftKey || me.altKey) return;
    e.preventDefault();
    ensure();
    const mine = ++token;
    status(pick(labels, 'loading', 'Loading'), false);
    m!.open();
    host
      .quickView!(handle)
      .then((p) => {
        if (mine !== token || !dlg) return;
        if (!p) return status(pick(labels, 'failed', 'Could not load this product'));
        const b = body();
        b.replaceChildren(build(p, host, labels, () => el.dispatchEvent(new CustomEvent(EVENT_CART_ADDED, { bubbles: true, detail: { productId: p.id } }))));
        setHidden(b, false);
        dlg.setAttribute('aria-label', p.title);
      })
      .catch(() => {
        if (mine === token && dlg) status(pick(labels, 'failed', 'Could not load this product'));
      });
  };
  const trigger = el.matches('a,button') ? el : el.querySelector<HTMLElement>('a,button');
  if (!trigger) return;
  return join(listen(trigger, 'click', onClick), () => {
    token++;
    m?.close();
    m?.off();
    dlg?.remove();
  });
};
