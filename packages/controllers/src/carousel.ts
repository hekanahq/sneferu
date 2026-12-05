import { EVENT_BLOCK_SELECT, EVENT_BLOCK_DESELECT } from './editor-hooks';
import { join, listen, mk, readConfig, setHidden, type Ctl } from './dom';

const SLIDE_TAGS = new Set(['DIV', 'FIGURE', 'ARTICLE', 'SECTION']);

/**
 * Upgrades an hk-carousel: shows its button bar, adds one dot per slide, moves one slide per
 * press (wrapping at the ends when `loop`), and runs autoplay with a pause button. Autoplay holds
 * while the pointer or focus is inside and never starts under prefers-reduced-motion.
 */
export const carousel: Ctl = (el) => {
  const c = readConfig(el);
  const track = el.querySelector<HTMLElement>('.sn-carousel-track');
  if (!c || !track) return;
  const slides = Array.from(track.children) as HTMLElement[];
  if (slides.length < 2) return;
  const q = <T extends HTMLElement>(s: string) => el.querySelector<T>(s);
  const bar = q<HTMLElement>('.sn-carousel-bar');
  const prev = q<HTMLButtonElement>('[data-hk-prev]');
  const next = q<HTMLButtonElement>('[data-hk-next]');
  const pause = q<HTMLButtonElement>('[data-hk-pause]');
  const dotsBox = q<HTMLElement>('[data-hk-dots]');
  const loop = c.loop !== false;
  const word = String(c.slide ?? '');
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rtl = () => (el.closest('[dir]')?.getAttribute('dir') || document.documentElement.getAttribute('dir')) === 'rtl';
  const last = slides.length - 1;

  slides.forEach((s, i) => {
    if (!SLIDE_TAGS.has(s.tagName) || s.hasAttribute('role')) return;
    s.setAttribute('role', 'group');
    if (word) s.setAttribute('aria-roledescription', word);
    if (!s.hasAttribute('aria-label') && !s.hasAttribute('aria-labelledby')) s.setAttribute('aria-label', `${i + 1} / ${slides.length}`);
  });

  const dots = dotsBox
    ? slides.map((_, i) => {
      const b = mk('button');
      b.type = 'button';
      b.setAttribute('aria-label', `${word} ${i + 1}`.trim());
      dotsBox.appendChild(b);
      return b;
    })
    : [];

  let idx = 0;
  const overflow = () => track.scrollWidth > track.clientWidth;
  const atStart = () => idx <= 0 || (overflow() && Math.abs(track.scrollLeft) < 2);
  const atEnd = () => idx >= last || (overflow() && track.scrollWidth - track.clientWidth - Math.abs(track.scrollLeft) < 2);
  const mark = (i: number) => {
    idx = i;
    dots.forEach((b, n) => (n === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    if (!loop) {
      if (prev) prev.disabled = atStart();
      if (next) next.disabled = atEnd();
    }
  };
  const edge = (r: DOMRect) => (rtl() ? -r.right : r.left);
  const go = (i: number) => {
    const target = slides[(i + slides.length) % slides.length]!;
    const sign = rtl() ? -1 : 1;
    const dx = sign * (edge(target.getBoundingClientRect()) - edge(track.getBoundingClientRect()));
    if (typeof track.scrollBy === 'function') track.scrollBy({ left: dx, behavior: reduce ? 'auto' : 'smooth' });
    else track.scrollLeft += dx;
    mark(slides.indexOf(target));
  };
  const step = (d: 1 | -1) => {
    if (d > 0 && atEnd()) {
      if (loop) go(0);
    } else if (d < 0 && atStart()) {
      if (loop) go(last);
    } else go(idx + d);
  };
  const nearest = () => {
    const t = edge(track.getBoundingClientRect());
    let best = 0;
    let dist = Infinity;
    slides.forEach((s, i) => {
      const d = Math.abs(edge(s.getBoundingClientRect()) - t);
      if (d < dist) {
        dist = d;
        best = i;
      }
    });
    return best;
  };

  let timer: ReturnType<typeof setInterval> | undefined;
  let paused = c.autoplay !== true || reduce;
  let hold = false;
  const interval = Math.max(2000, Number(c.interval) || 5000);
  const run = () => {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
    const moving = !paused && !hold;
    if (moving) timer = setInterval(() => step(1), interval);
    track.setAttribute('aria-live', moving ? 'off' : 'polite');
  };
  const setPaused = (p: boolean) => {
    paused = p;
    el.classList.toggle('sn-paused', p);
    pause?.setAttribute('aria-label', String((p ? c.play : c.pause) ?? ''));
    run();
  };
  let frame = 0;
  const offs = [
    listen(el, 'click', (e: Event) => {
      const t = (e.target as Element | null)?.closest?.('button');
      if (!t || !el.contains(t)) return;
      if (t === prev) step(-1);
      else if (t === next) step(1);
      else if (t === pause) setPaused(!paused);
      else if (dots.includes(t as HTMLButtonElement)) go(dots.indexOf(t as HTMLButtonElement));
    }),
    listen(el, EVENT_BLOCK_SELECT, (e: Event) => {
      const i = slides.findIndex((s) => s.contains(e.target as Node));
      if (i < 0) return;
      hold = true;
      run();
      go(i);
    }),
    listen(el, EVENT_BLOCK_DESELECT, () => { hold = false; run(); }),
    listen(track, 'scroll', () => {
      if (frame || typeof requestAnimationFrame !== 'function') return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        mark(nearest());
      });
    }),
  ];
  if (c.autoplay === true) {
    const holdOn = () => { hold = true; run(); };
    const holdOff = () => { hold = false; run(); };
    offs.push(
      listen(el, 'mouseenter', holdOn),
      listen(el, 'mouseleave', holdOff),
      listen(el, 'focusin', holdOn),
      listen(el, 'focusout', (e: FocusEvent) => {
        if (!(e.relatedTarget instanceof Node && el.contains(e.relatedTarget))) holdOff();
      }),
    );
    setPaused(paused);
  }
  mark(0);
  if (bar) setHidden(bar, false);

  return join(...offs, () => {
    if (timer !== undefined) clearInterval(timer);
    for (const b of dots) b.remove();
    el.classList.remove('sn-paused');
    if (bar) setHidden(bar, true);
  });
};
