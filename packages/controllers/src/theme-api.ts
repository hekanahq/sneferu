import { EVENT_CART_ADDED, EVENT_VARIANT_CHANGE, type CartHost, type CartLine, type ThemeProduct, type ThemeVariant } from './host';

/** Semver of `window.hekana`. A major bump may break scripts; minor adds; patch fixes. */
export const HEKANA_API_VERSION = '1.0.0';

/** Customer events a theme script may read. Same names the Pixel Manager SDK emits. */
export const HEKANA_EVENTS = [
  'page_viewed', 'product_viewed', 'collection_viewed', 'search_submitted',
  'cart_viewed', 'product_added_to_cart', 'checkout_started', 'purchase',
] as const;
export type HekanaEventName = (typeof HEKANA_EVENTS)[number];

export const EVENT_SECTION_LOAD = 'hk:section-load';
export const EVENT_SECTION_UNLOAD = 'hk:section-unload';
export const EVENT_SCRIPT_ERROR = 'hk:script-error';

type Fn = (...a: any[]) => void;

export interface HekanaEvent { name: HekanaEventName; data: Readonly<Record<string, string | number | string[]>>; at: number }

const str = (v: unknown, max: number): string | undefined => (typeof v === 'string' && v !== '' ? v.slice(0, max) : undefined);
const num = (v: unknown, min = 0, max = 1e12): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : undefined);
const ids = (v: unknown): string[] | undefined => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 100).map((x) => x.slice(0, 64)) : undefined);
const compact = (o: Record<string, string | number | string[] | undefined>): Record<string, string | number | string[]> => {
  const out: Record<string, string | number | string[]> = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined) out[k] = v;
  return out;
};

/**
 * Copies only the allow-listed fields of an event. A key that is not named here is never copied,
 * so a name, email, phone, address, IP or free-form field cannot reach a theme script.
 */
export function publicEventData(name: HekanaEventName, raw: unknown): Record<string, string | number | string[]> {
  const d = (typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  switch (name) {
    case 'page_viewed': return {};
    case 'product_viewed': return compact({ productId: str(d.productId, 64), name: str(d.name, 200), price: num(d.price) });
    case 'collection_viewed': return compact({ collectionId: str(d.categoryId ?? d.collectionId ?? d.id, 64), slug: str(d.slug, 120), name: str(d.name, 200) });
    case 'search_submitted': return compact({ query: str(d.query ?? d.q ?? d.text, 200), resultCount: num(d.resultsCount ?? d.resultCount, 0, 1e7) });
    case 'cart_viewed':
    case 'checkout_started': return compact({ itemCount: num(d.itemCount ?? d.numItems, 0, 1e5), totalCents: num(d.totalCents ?? d.total), productIds: ids(d.productIds) });
    case 'product_added_to_cart': return compact({ productId: str(d.productId, 64), name: str(d.name, 200), price: num(d.price), quantity: num(d.quantity, 1, 9999) });
    case 'purchase': return compact({ orderId: str(d.orderId, 64), totalCents: num(d.totalCents), productIds: ids(d.productIds), numItems: num(d.numItems, 0, 1e5) });
  }
}

function publicVariant(v: unknown): ThemeVariant | null {
  if (typeof v !== 'object' || v === null) return null;
  const d = v as Record<string, unknown>;
  const id = str(d.id, 64);
  if (!id) return null;
  const out: ThemeVariant = { id };
  const title = str(d.title, 200); if (title !== undefined) out.title = title;
  const sku = str(d.sku, 80); if (sku !== undefined) out.sku = sku;
  const price = num(d.price); if (price !== undefined) out.price = price;
  const cmp = num(d.compareAtPrice); if (cmp !== undefined) out.compareAtPrice = cmp;
  if (typeof d.available === 'boolean') out.available = d.available;
  return Object.freeze(out);
}

function publicProduct(p: ThemeProduct | null | undefined): ThemeProduct | null {
  if (!p || typeof p !== 'object') return null;
  const id = str(p.id, 64);
  if (!id) return null;
  const out: ThemeProduct = { id };
  const handle = str(p.handle, 120); if (handle !== undefined) out.handle = handle;
  const title = str(p.title, 200); if (title !== undefined) out.title = title;
  const url = str(p.url, 300); if (url !== undefined) out.url = url;
  const price = num(p.price); if (price !== undefined) out.price = price;
  if (Array.isArray(p.variants)) out.variants = Object.freeze(p.variants.slice(0, 250).map(publicVariant).filter((v): v is ThemeVariant => v !== null)) as ThemeVariant[];
  return Object.freeze(out);
}

const freezeLines = (lines: CartLine[]): readonly Readonly<CartLine>[] => Object.freeze(lines.map((l) => Object.freeze({ ...l })));

export interface ThemeApiOptions {
  win: Window & typeof globalThis;
  host: CartHost;
}

export interface ThemeApiHandle {
  api: Record<string, unknown>;
  /** The script whose top-level code is running now; callbacks registered meanwhile are logged under its name. */
  setCurrentScript(name: string | null): void;
  /** Logs and reports an error from a theme script. Never throws. */
  report(script: string, phase: string, error: unknown): void;
  dispose(): void;
}

class Bus {
  private map = new Map<string, Set<{ fn: Fn; script: string }>>();
  constructor(private report: (script: string, phase: string, e: unknown) => void, private current: () => string) {}
  on(type: string, fn: unknown): () => void {
    if (typeof fn !== 'function') return () => {};
    const entry = { fn: fn as Fn, script: this.current() };
    let set = this.map.get(type);
    if (!set) this.map.set(type, (set = new Set()));
    set.add(entry);
    return () => void set!.delete(entry);
  }
  off(type: string, fn: unknown): void {
    const set = this.map.get(type);
    if (!set) return;
    for (const e of set) if (e.fn === fn) set.delete(e);
  }
  emit(type: string, payload: unknown): void {
    for (const e of [...(this.map.get(type) ?? [])]) {
      try { e.fn(payload); } catch (err) { this.report(e.script, `${type} handler`, err); }
    }
  }
  clear(): void { this.map.clear(); }
}

/** Builds `window.hekana`. Every callback a script registers runs inside a try/catch that logs the script name. */
export function installThemeApi({ win, host }: ThemeApiOptions): ThemeApiHandle {
  let currentScript = 'unknown';
  const report = (script: string, phase: string, error: unknown): void => {
    const message = error instanceof Error ? error.message : String(error);
    try { console.error(`[hekana] theme script "${script}" ${phase} failed: ${message}`); } catch { /* console may be missing */ }
    try { win.document.dispatchEvent(new win.CustomEvent(EVENT_SCRIPT_ERROR, { detail: { script, phase, message } })); } catch { /* ignore */ }
  };
  const bus = new Bus(report, () => currentScript);
  const doc = win.document;
  const downs: Array<() => void> = [];

  let variant: ThemeVariant | null = null;
  const onVariant = (e: Event) => {
    variant = publicVariant((e as CustomEvent).detail?.variant);
    bus.emit('variantchange', variant);
  };
  doc.addEventListener(EVENT_VARIANT_CHANGE, onVariant);
  downs.push(() => doc.removeEventListener(EVENT_VARIANT_CHANGE, onVariant));

  const section = (kind: 'load' | 'unload') => (e: Event) => {
    const el = e.target as HTMLElement | null;
    bus.emit(`section:${kind}`, Object.freeze({ id: el?.getAttribute?.('data-hk-section') ?? el?.id ?? '', el }));
  };
  const onLoad = section('load');
  const onUnload = section('unload');
  doc.addEventListener(EVENT_SECTION_LOAD, onLoad);
  doc.addEventListener(EVENT_SECTION_UNLOAD, onUnload);
  downs.push(() => { doc.removeEventListener(EVENT_SECTION_LOAD, onLoad); doc.removeEventListener(EVENT_SECTION_UNLOAD, onUnload); });

  const onAdded = (e: Event) => bus.emit('cart:added', (e as CustomEvent).detail ? Object.freeze({ ...(e as CustomEvent).detail }) : null);
  doc.addEventListener(EVENT_CART_ADDED, onAdded);
  downs.push(() => doc.removeEventListener(EVENT_CART_ADDED, onAdded));

  downs.push(host.subscribe((lines) => bus.emit('cart:change', freezeLines(lines))));
  if (host.subscribeEvents) {
    downs.push(host.subscribeEvents((name, data) => {
      if (!(HEKANA_EVENTS as readonly string[]).includes(name)) return;
      const n = name as HekanaEventName;
      bus.emit('event', Object.freeze({ name: n, data: Object.freeze(publicEventData(n, data)), at: Date.now() }));
    }));
  }

  const dir = (): 'rtl' | 'ltr' => {
    const root = doc.querySelector('[data-hk-theme]');
    const d = root?.getAttribute('dir') ?? doc.documentElement.getAttribute('dir');
    return d === 'rtl' || d === 'ltr' ? d : host.locale === 'ar' ? 'rtl' : 'ltr';
  };

  const cart = Object.freeze({
    get: () => freezeLines(host.get()),
    add: (input: { productId: string; variantId?: string; quantity?: number }) => {
      const quantity = Math.max(1, Math.min(9999, Math.floor(Number(input?.quantity ?? 1)) || 1));
      if (typeof input?.productId !== 'string' || input.productId === '') return Promise.resolve({ ok: false, message: 'productId is required' });
      return host.add({ productId: input.productId, ...(input.variantId ? { variantId: String(input.variantId) } : {}), quantity });
    },
    update: (key: string, quantity: number) => host.update(String(key), Math.max(0, Math.floor(Number(quantity)) || 0)),
    remove: (key: string) => host.remove(String(key)),
    on: (type: 'change' | 'added', fn: (payload: unknown) => void) => bus.on(`cart:${type}`, fn),
    off: (type: 'change' | 'added', fn: (payload: unknown) => void) => bus.off(`cart:${type}`, fn),
  });

  const product = Object.freeze({
    get: (): ThemeProduct | null => { try { return publicProduct(host.product?.()); } catch { return null; } },
    getVariant: (): ThemeVariant | null => variant,
    on: (type: 'variantchange', fn: (v: ThemeVariant | null) => void) => bus.on(type, fn),
    off: (type: 'variantchange', fn: (v: ThemeVariant | null) => void) => bus.off(type, fn),
  });

  const events = Object.freeze({
    names: Object.freeze([...HEKANA_EVENTS]),
    subscribe: (fn: (e: HekanaEvent) => void, filter?: HekanaEventName | HekanaEventName[]) => {
      const only = filter === undefined ? null : Array.isArray(filter) ? filter : [filter];
      return bus.on('event', (e: HekanaEvent) => { if (!only || only.includes(e.name)) fn(e); });
    },
  });

  const api = Object.freeze({
    version: HEKANA_API_VERSION,
    locale: host.locale,
    get direction() { return dir(); },
    currency: host.currency,
    formatMoney: (minor: number) => host.format(Number(minor) || 0),
    cart,
    product,
    events,
    on: (type: 'section:load' | 'section:unload', fn: (d: { id: string; el: HTMLElement | null }) => void) => (type === 'section:load' || type === 'section:unload' ? bus.on(type, fn) : () => {}),
    off: (type: 'section:load' | 'section:unload', fn: (d: { id: string; el: HTMLElement | null }) => void) => bus.off(type, fn),
  });

  Object.defineProperty(win, 'hekana', { value: api, configurable: true, enumerable: true, writable: false });

  return {
    api,
    setCurrentScript: (name) => { currentScript = name ?? 'unknown'; },
    report,
    dispose: () => {
      for (const d of downs.splice(0)) { try { d(); } catch { /* ignore */ } }
      bus.clear();
      try { if ((win as unknown as { hekana?: unknown }).hekana === api) delete (win as unknown as { hekana?: unknown }).hekana; } catch { /* ignore */ }
    },
  };
}

/** The editor calls these when it adds, replaces or removes a section so scripts can re-init. */
export function notifySectionLoad(el: Element): void {
  el.dispatchEvent(new (el.ownerDocument.defaultView as typeof globalThis).CustomEvent(EVENT_SECTION_LOAD, { bubbles: true }));
}
export function notifySectionUnload(el: Element): void {
  el.dispatchEvent(new (el.ownerDocument.defaultView as typeof globalThis).CustomEvent(EVENT_SECTION_UNLOAD, { bubbles: true }));
}
