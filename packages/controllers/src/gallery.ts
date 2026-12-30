import { EVENT_VARIANT_CHANGE, EVENT_VARIANT_IMAGE } from './host';
import { findSlide } from './variant-image';
import { all, join, listen, type Ctl } from './dom';
import { modal } from './modal';

export const gallery: Ctl = (el, _host, root) => {
  const slides = all(el, '[data-hk-slide]');
  const thumbs = all(el, '[data-hk-thumb]');
  if (!slides.length) return;
  const show = (i: number) => {
    slides.forEach((s, n) => {
      s.classList.toggle('sn-active', n === i);
      if (n === i) s.removeAttribute('hidden');
      else { s.setAttribute('hidden', ''); s.querySelector('video')?.pause(); }
    });
    thumbs.forEach((t, n) => {
      if (n === i) t.setAttribute('aria-current', 'true');
      else t.removeAttribute('aria-current');
    });
  };
  const idx = (t: Element | null) => (t ? thumbs.indexOf(t as HTMLElement) : -1);
  const rtl = () => (el.closest('[dir]')?.getAttribute('dir') || document.documentElement.getAttribute('dir')) === 'rtl';
  const stacked = el.classList.contains('sn-gallery-stacked');
  const offZoom = lightbox(el, slides, rtl, (s) => {
    if (!stacked) show(slides.indexOf(s));
  });
  // a stacked gallery shows every image; the thumbnails are plain anchors there
  const own = () => el.getAttribute('data-hk-product');
  const forMe = (d: any) => !(own() && d?.productId && String(d.productId) !== own());
  // A photo the gallery does not list (a variant or colour photo): show it as one extra, replaceable slide at the end.
  const extraFor = (image: string): number => {
    slides.filter((s) => s.hasAttribute('data-hk-extra')).forEach((s) => {
      slides.splice(slides.indexOf(s), 1);
      s.remove();
    });
    const base = slides[0];
    if (!base) return -1;
    const x = base.cloneNode(true) as HTMLElement;
    x.removeAttribute('id');
    x.classList.remove('sn-active');
    x.setAttribute('data-hk-extra', '');
    x.setAttribute('data-hk-slide', String(slides.length));
    x.setAttribute('data-hk-src', image);
    const img = x.querySelector('img');
    if (!img) return -1;
    img.setAttribute('src', image);
    for (const a of ['srcset', 'sizes', 'fetchpriority', 'loading', 'width', 'height']) img.removeAttribute(a);
    const z = x.querySelector('[data-hk-zoom]');
    if (z) {
      z.setAttribute('href', image);
      z.setAttribute('data-hk-zoom', String(stills(slides).length));
    }
    base.parentElement?.insertBefore(x, base.parentElement.querySelector('[data-hk-video]'));
    slides.push(x);
    return slides.length - 1;
  };
  // On a phone the picker sits well below the gallery, so a shopper who taps a colour never sees the photo change. Bring the gallery back into view when a tap swapped the photo and less than half of it is on screen.
  const reveal = () => {
    const r = el.getBoundingClientRect?.();
    if (!r || !r.height) return;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const shown = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    if (shown >= Math.min(r.height, vh) / 2) return;
    el.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  };
  const goTo = (image: unknown, user = false) => {
    if (typeof image !== 'string' || !image) return;
    let i = findSlide(slides.map((s) => s.getAttribute('data-hk-src')), image);
    if (i < 0) i = extraFor(image);
    if (i < 0) return;
    if (stacked) slides[i]!.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    else {
      const changed = !slides[i]!.classList.contains('sn-active');
      show(i);
      if (user && changed) reveal();
    }
  };
  const onImage = (e: Event) => {
    const d = (e as CustomEvent).detail;
    if (forMe(d)) goTo(d?.image, d?.user === true);
  };
  const onVariant = (e: Event) => {
    const d = (e as CustomEvent).detail;
    if (forMe(d)) goTo(d?.variant?.image);
  };
  if (stacked) return join(offZoom, listen(root as unknown as EventTarget, EVENT_VARIANT_IMAGE, onImage), listen(root as unknown as EventTarget, EVENT_VARIANT_CHANGE, onVariant));
  show(0);

  const onClick = (e: Event) => {
    const i = idx((e.target as Element | null)?.closest?.('[data-hk-thumb]') ?? null);
    if (i < 0) return;
    e.preventDefault();
    show(i);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const i = idx((e.target as Element | null)?.closest?.('[data-hk-thumb]') ?? null);
    if (i < 0) return;
    const n = Math.min(thumbs.length - 1, Math.max(0, i + ((e.key === 'ArrowRight') !== rtl() ? 1 : -1)));
    e.preventDefault();
    show(n);
    thumbs[n]?.focus();
  };
  return join(
    offZoom,
    listen(el, 'click', onClick),
    listen(el, 'keydown', onKey),
    listen(root as unknown as EventTarget, EVENT_VARIANT_IMAGE, onImage),
    listen(root as unknown as EventTarget, EVENT_VARIANT_CHANGE, onVariant),
  );
};

/**
 * The full-screen view of a gallery rendered with `zoom`: a slide's [data-hk-zoom] link opens it
 * at that image; previous/next and the arrow keys move through the images (mirrored right to
 * left), the zoom button or a click on the image doubles it and lets the shopper pan, and closing
 * leaves the gallery on the image last seen.
 */
/** The image slides: a video has no full-screen view. */
const stills = (slides: HTMLElement[]) => slides.filter((s) => !s.hasAttribute('data-hk-video'));

function lightbox(el: HTMLElement, slides: HTMLElement[], rtl: () => boolean, done: (slide: HTMLElement) => void): () => void {
  const dlg = el.querySelector<HTMLDialogElement>('dialog[data-hk-lightbox]');
  const img = dlg?.querySelector<HTMLImageElement>('.sn-lightbox-stage img');
  const stage = img?.parentElement;
  if (!dlg || !img || !stage) return () => {};
  const count = dlg.querySelector<HTMLElement>('.sn-lightbox-count');
  const zoomBtn = dlg.querySelector<HTMLElement>('[data-hk-zoom-toggle]');
  let at = 0;
  const zoom = (on: boolean) => {
    stage.classList.toggle('sn-zoomed', on);
    zoomBtn?.setAttribute('aria-pressed', String(on));
    if (on) stage.scrollTo?.({ left: ((stage.scrollWidth - stage.clientWidth) / 2) * (rtl() ? -1 : 1), top: (stage.scrollHeight - stage.clientHeight) / 2 });
  };
  const show = (i: number) => {
    const pics = stills(slides);
    at = (i + pics.length) % pics.length;
    const s = pics[at]!;
    img.src = s.getAttribute('data-hk-src') || '';
    img.alt = s.querySelector('img')?.getAttribute('alt') || '';
    if (count) count.textContent = pics.length > 1 ? `${at + 1} / ${pics.length}` : '';
    zoom(false);
  };
  const m = modal(dlg, {
    onKey: (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      show(at + ((e.key === 'ArrowRight') !== rtl() ? 1 : -1));
    },
    onClose: () => {
      zoom(false);
      done(stills(slides)[at]!);
    },
  });
  return join(
    listen(el, 'click', (e: Event) => {
      const a = (e.target as Element | null)?.closest?.('[data-hk-zoom]');
      if (!a || !el.contains(a)) return;
      e.preventDefault();
      show(Number(a.getAttribute('data-hk-zoom')) || 0);
      m.open();
    }),
    listen(dlg, 'click', (e: Event) => {
      const t = (e.target as Element | null)?.closest?.('button,img');
      if (!t) return;
      if (t.hasAttribute('data-hk-prev')) show(at - 1);
      else if (t.hasAttribute('data-hk-next')) show(at + 1);
      else if (t === zoomBtn || t === img) zoom(!stage.classList.contains('sn-zoomed'));
    }),
    m.off,
  );
}
