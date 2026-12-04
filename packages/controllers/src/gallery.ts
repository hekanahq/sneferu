import { EVENT_VARIANT_CHANGE } from './host';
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
      else s.setAttribute('hidden', '');
    });
    thumbs.forEach((t, n) => {
      if (n === i) t.setAttribute('aria-current', 'true');
      else t.removeAttribute('aria-current');
    });
  };
  const idx = (t: Element | null) => (t ? thumbs.indexOf(t as HTMLElement) : -1);
  const rtl = () => (el.closest('[dir]')?.getAttribute('dir') || document.documentElement.getAttribute('dir')) === 'rtl';
  const stacked = el.classList.contains('sn-gallery-stacked');
  const offZoom = lightbox(el, slides, rtl, (i) => {
    if (!stacked) show(i);
  });
  // a stacked gallery shows every image; the thumbnails are plain anchors there
  if (stacked) return offZoom;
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
  const onVariant = (e: Event) => {
    const d = (e as CustomEvent).detail;
    const own = el.getAttribute('data-hk-product');
    if (own && d?.productId && String(d.productId) !== own) return;
    const src = d?.variant?.image;
    if (typeof src !== 'string') return;
    const i = slides.findIndex((s) => s.getAttribute('data-hk-src') === src);
    if (i >= 0) show(i);
  };
  return join(
    offZoom,
    listen(el, 'click', onClick),
    listen(el, 'keydown', onKey),
    listen(root as unknown as EventTarget, EVENT_VARIANT_CHANGE, onVariant),
  );
};

/**
 * The full-screen view of a gallery rendered with `zoom`: a slide's [data-hk-zoom] link opens it
 * at that image; previous/next and the arrow keys move through the images (mirrored right to
 * left), the zoom button or a click on the image doubles it and lets the shopper pan, and closing
 * leaves the gallery on the image last seen.
 */
function lightbox(el: HTMLElement, slides: HTMLElement[], rtl: () => boolean, done: (i: number) => void): () => void {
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
    at = (i + slides.length) % slides.length;
    const s = slides[at]!;
    img.src = s.getAttribute('data-hk-src') || '';
    img.alt = s.querySelector('img')?.getAttribute('alt') || '';
    if (count) count.textContent = slides.length > 1 ? `${at + 1} / ${slides.length}` : '';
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
      done(at);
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
