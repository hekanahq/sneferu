import { readConfig, safeUrl, type Ctl } from './dom';
import { installThemeApi, type ThemeApiHandle } from './theme-api';
import type { CartHost } from './host';

interface Shared { handle: ThemeApiHandle; queue: Promise<void>; loaded: Set<string>; users: number }
const shared = new WeakMap<CartHost, Shared>();

const LOADS = ['defer', 'idle', 'interaction', 'visible'];
const INTERACTION = ['pointerdown', 'keydown', 'touchstart', 'scroll', 'mousemove'] as const;

const disabled = (el: Element, host: CartHost): boolean => host.disableThemeScripts === true || el.closest('[data-hk-scripts="off"]') !== null;

const importModule = (url: string): Promise<unknown> => import(/* @vite-ignore */ /* webpackIgnore: true */ url);

/**
 * Loads one theme script (`<hk-script>`). The module is imported inside a try/catch after the page is ready,
 * so a script that throws is logged with its name and never reaches the core runtime. Scripts load one at a time,
 * so the name of the script whose top level is running is known while it registers callbacks.
 * Nothing loads, and `window.hekana` is not installed, when the host set `disableThemeScripts`.
 */
export const themeScript: Ctl = (el, host) => {
  if (disabled(el, host)) return;
  const c = readConfig(el);
  const src = c && typeof c.src === 'string' ? safeUrl(c.src) : null;
  if (!src) return;
  const name = c && typeof c.name === 'string' && c.name ? c.name.slice(0, 60) : 'script';
  const load = c && typeof c.load === 'string' && LOADS.includes(c.load) ? c.load : 'defer';
  const doc = el.ownerDocument;
  const win = doc.defaultView as (Window & typeof globalThis) | null;
  if (!win) return;

  let state = shared.get(host);
  if (!state) {
    state = { handle: installThemeApi({ win, host }), queue: Promise.resolve(), loaded: new Set(), users: 0 };
    shared.set(host, state);
  }
  const st = state;
  st.users++;

  let cancelled = false;
  const run = (): void => {
    if (cancelled || st.loaded.has(src)) return;
    st.loaded.add(src);
    st.queue = st.queue.then(async () => {
      if (cancelled || disabled(el, host)) return;
      st.handle.setCurrentScript(name);
      try {
        await (host.loadScript ?? importModule)(src);
      } catch (e) {
        st.handle.report(name, 'load', e);
      } finally {
        st.handle.setCurrentScript(null);
      }
    });
  };

  const cleanups: Array<() => void> = [];
  const afterReady = (fn: () => void): void => {
    if (doc.readyState === 'loading') {
      const f = () => fn();
      doc.addEventListener('DOMContentLoaded', f, { once: true });
      cleanups.push(() => doc.removeEventListener('DOMContentLoaded', f));
    } else {
      const t = win.setTimeout(fn, 0);
      cleanups.push(() => win.clearTimeout(t));
    }
  };

  if (load === 'defer') afterReady(run);
  else if (load === 'idle') {
    afterReady(() => {
      const ric = (win as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (n: number) => void }).requestIdleCallback;
      if (ric) {
        const id = ric.call(win, run, { timeout: 2000 });
        cleanups.push(() => (win as unknown as { cancelIdleCallback?: (n: number) => void }).cancelIdleCallback?.(id));
      } else {
        const t = win.setTimeout(run, 200);
        cleanups.push(() => win.clearTimeout(t));
      }
    });
  } else if (load === 'interaction') {
    const go = () => { for (const d of off.splice(0)) d(); run(); };
    const off: Array<() => void> = INTERACTION.map((t) => {
      win.addEventListener(t, go, { once: true, passive: true });
      return () => win.removeEventListener(t, go);
    });
    cleanups.push(() => { for (const d of off.splice(0)) d(); });
  } else {
    const target = el.parentElement ?? el;
    const IO = (win as unknown as { IntersectionObserver?: typeof IntersectionObserver }).IntersectionObserver;
    if (!IO) afterReady(run);
    else {
      const io = new IO((entries) => { if (entries.some((e) => e.isIntersecting)) { io.disconnect(); run(); } }, { rootMargin: '200px' });
      io.observe(target);
      cleanups.push(() => io.disconnect());
    }
  }

  return () => {
    cancelled = true;
    for (const d of cleanups.splice(0)) { try { d(); } catch { /* ignore */ } }
    if (--st.users <= 0) {
      st.handle.dispose();
      shared.delete(host);
    }
  };
};
