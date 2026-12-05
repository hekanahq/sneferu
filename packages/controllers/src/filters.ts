import { EVENT_CONTENT_REPLACED } from './host';
import { join, listen, readConfig, type Ctl } from './dom';

const adopt = (from: Element): Node[] => {
  for (const s of Array.from(from.querySelectorAll('script'))) s.remove();
  return Array.from(from.childNodes).map((n) => document.importNode(n, true));
};

/**
 * `<hk-filters>`: the filter form is a plain GET form (it works, and the URL is shareable, with no
 * JavaScript). With this controller a change updates the product area in place: the page is
 * fetched through `host.fetchPage`, the results area and the form are replaced from it, the
 * address is updated and the new count is announced. Anything unexpected falls back to a normal
 * page load.
 */
export const filters: Ctl = (el, host) => {
  if (typeof host.fetchPage !== 'function' || el.tagName !== 'FORM') return;
  const form = el as HTMLFormElement;
  const cfg = readConfig(el) ?? {};
  const targetId = typeof cfg.target === 'string' ? cfg.target : '';
  const labels = (cfg.labels && typeof cfg.labels === 'object' ? cfg.labels : {}) as Record<string, string>;
  if (!targetId || !document.getElementById(targetId)) return;
  const index = Array.from(document.querySelectorAll('form[data-hk-controller="filters"]')).indexOf(form);

  let timer: ReturnType<typeof setTimeout> | undefined;
  let ctl: AbortController | null = null;

  const target = () => document.getElementById(targetId);
  const say = (text: string) => {
    const s = form.querySelector('.sn-filters-status');
    if (s) s.textContent = text;
  };
  const query = (): string => {
    const params = new URLSearchParams();
    for (const [k, v] of new FormData(form)) {
      if (typeof v === 'string' && v.trim() !== '') params.append(k, v.trim());
    }
    const q = params.toString();
    const action = form.getAttribute('action') || location.pathname;
    return q ? `${action}${action.includes('?') ? '&' : '?'}${q}` : action;
  };

  const load = async (url: string, push: boolean) => {
    ctl?.abort();
    const mine = (ctl = new AbortController());
    form.setAttribute('aria-busy', 'true');
    try {
      const html = await host.fetchPage!(url, mine.signal);
      if (mine.signal.aborted) return;
      if (html === null) return void location.assign(url);
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const nextArea = doc.getElementById(targetId);
      const nextForm = doc.querySelectorAll('form[data-hk-controller="filters"]')[Math.max(0, index)];
      const area = target();
      if (!nextArea || !area) return void location.assign(url);
      const focused = document.activeElement;
      const key = focused && form.contains(focused) ? `${(focused as HTMLInputElement).name}\u0000${(focused as HTMLInputElement).value}` : null;
      area.replaceChildren(...adopt(nextArea));
      if (nextForm) form.replaceChildren(...adopt(nextForm));
      if (key) {
        const [name, value] = key.split('\u0000');
        const again = Array.from(form.querySelectorAll<HTMLInputElement>('input')).find((i) => i.name === name && (i.type === 'number' || i.value === value));
        again?.focus();
      }
      if (push) {
        try {
          history.pushState({ hkFilters: true }, '', url);
        } catch {
          /* keep the old address */
        }
      }
      const total = Number(nextForm?.getAttribute('data-hk-config') && readConfig(nextForm)?.total);
      if (Number.isFinite(total)) say((labels.results || '{n}').replace('{n}', String(total)));
      area.dispatchEvent(new CustomEvent(EVENT_CONTENT_REPLACED, { bubbles: true }));
    } catch {
      if (!mine.signal.aborted) {
        say(labels.failed || '');
        location.assign(url);
      }
    } finally {
      if (ctl === mine) form.removeAttribute('aria-busy');
    }
  };

  return join(
    listen(form, 'submit', (e: Event) => {
      e.preventDefault();
      if (timer !== undefined) clearTimeout(timer);
      void load(query(), true);
    }),
    listen(form, 'change', () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = setTimeout(() => void load(query(), true), 300);
    }),
    listen(window, 'popstate', () => void load(location.pathname + location.search, false)),
    () => {
      if (timer !== undefined) clearTimeout(timer);
      ctl?.abort();
    },
  );
};
