/**
 * A small list of ids kept in `localStorage` (wishlist, compare). It works without storage
 * (private mode, blocked cookies) by keeping the list in memory for the page.
 */
export interface IdStore {
  get(): string[];
  has(id: string): boolean;
  set(ids: string[]): void;
  /** Adds `id` unless the list already holds `limit` ids; false when it is full. */
  add(id: string, limit?: number): boolean;
  remove(id: string): void;
  subscribe(fn: (ids: string[]) => void): () => void;
}

const MAX_IDS = 200;
const memory = new Map<string, string[]>();
/** Keys whose last write to storage failed: the in-memory copy is the truth for these. */
const unsaved = new Set<string>();
const stores = new Map<string, IdStore>();

const clean = (v: unknown, max: number): string[] => {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) {
    if (typeof x === 'string' && x.length > 0 && x.length <= 80 && !out.includes(x)) out.push(x);
    if (out.length >= max) break;
  }
  return out;
};

export function idStore(key: string): IdStore {
  const max = MAX_IDS;
  const cached = stores.get(key);
  if (cached) return cached;
  const subs = new Set<(ids: string[]) => void>();
  const read = (): string[] => {
    try {
      const raw = globalThis.localStorage?.getItem(key);
      if (raw !== undefined && !unsaved.has(key)) return raw === null ? [] : clean(JSON.parse(raw), max);
    } catch {
      /* storage blocked or the value is not JSON */
    }
    return memory.get(key) ?? [];
  };
  const emit = (ids: string[]) => {
    for (const f of [...subs]) {
      try {
        f(ids);
      } catch {
        /* one listener must not stop the others */
      }
    }
  };
  const write = (ids: string[]) => {
    const next = clean(ids, max);
    memory.set(key, next);
    try {
      globalThis.localStorage?.setItem(key, JSON.stringify(next));
      unsaved.delete(key);
    } catch {
      unsaved.add(key);
    }
    emit(next);
  };
  const onStorage = (e: Event) => {
    if ((e as StorageEvent).key === key) emit(read());
  };
  let listening = false;
  const store: IdStore = {
    get: read,
    has: (id) => read().includes(id),
    set: write,
    add(id, limit = max) {
      const cur = read();
      if (cur.includes(id)) return true;
      if (cur.length >= Math.min(limit, max)) return false;
      write([...cur, id]);
      return true;
    },
    remove(id) {
      const cur = read();
      if (cur.includes(id)) write(cur.filter((x) => x !== id));
    },
    subscribe(fn) {
      subs.add(fn);
      if (!listening && typeof globalThis.addEventListener === 'function') {
        globalThis.addEventListener('storage', onStorage);
        listening = true;
      }
      return () => {
        subs.delete(fn);
        if (subs.size === 0 && listening) {
          globalThis.removeEventListener('storage', onStorage);
          listening = false;
        }
      };
    },
  };
  stores.set(key, store);
  return store;
}

export const storeKey = (name: string, scope?: string): string => `hk:${name}${scope ? `:${scope}` : ''}`;
