// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { startControllers } from './index';
import { makeHost } from './test-host';

const cfg = (o: Record<string, unknown> = {}) => JSON.stringify({ loop: true, autoplay: false, interval: 5000, slide: 'Slide', pause: 'Pause', play: 'Play', ...o });
const html = (o?: Record<string, unknown>, slides = 3, pause = false) => `
<section id="c" class="sn-carousel" data-hk-controller="carousel" data-hk-config='${cfg(o)}'>
  <div class="sn-carousel-track" tabindex="0">${Array.from({ length: slides }, (_, i) => `<div id="s${i}">S${i}</div>`).join('')}<a id="link" href="/x">link</a></div>
  <div class="sn-carousel-bar" hidden><button type="button" data-hk-prev aria-label="Previous slide"></button><div data-hk-dots></div><button type="button" data-hk-next aria-label="Next slide"></button>${pause ? '<button type="button" data-hk-pause aria-label="Pause"></button>' : ''}</div>
</section>`;
const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
const click = (e: Element) => e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
const dots = () => Array.from(document.querySelectorAll<HTMLButtonElement>('[data-hk-dots] button'));
const current = () => dots().findIndex((d) => d.getAttribute('aria-current') === 'true');

function setup(o?: Record<string, unknown>, slides?: number, pause?: boolean) {
  document.body.innerHTML = html(o, slides, pause);
  const track = $('.sn-carousel-track');
  const scrollBy = vi.fn();
  (track as unknown as { scrollBy: unknown }).scrollBy = scrollBy;
  // lay the slides out 100px apart from the track's start
  Array.from(track.children).forEach((s, i) => {
    (s as HTMLElement).getBoundingClientRect = () => ({ left: i * 100, right: i * 100 + 100, top: 0, bottom: 0, width: 100, height: 0, x: 0, y: 0, toJSON() {} }) as DOMRect;
  });
  track.getBoundingClientRect = () => ({ left: 0, right: 100, top: 0, bottom: 0, width: 100, height: 0, x: 0, y: 0, toJSON() {} }) as DOMRect;
  return { td: startControllers(document.body, makeHost().host), scrollBy };
}

describe('carousel', () => {
  afterEach(() => vi.useRealTimers());

  it('shows the bar, adds one labelled dot per slide and labels the slides', () => {
    const { td } = setup();
    expect($('.sn-carousel-bar').hasAttribute('hidden')).toBe(false);
    expect(dots().map((d) => d.getAttribute('aria-label'))).toEqual(['Slide 1', 'Slide 2', 'Slide 3', 'Slide 4']);
    expect(current()).toBe(0);
    expect($('#s1').getAttribute('role')).toBe('group');
    expect($('#s1').getAttribute('aria-roledescription')).toBe('Slide');
    expect($('#s1').getAttribute('aria-label')).toBe('2 / 4');
    expect($('#link').hasAttribute('role')).toBe(false);
    td();
    expect(dots()).toHaveLength(0);
    expect($('.sn-carousel-bar').hasAttribute('hidden')).toBe(true);
  });

  it('moves one slide per press and wraps at the ends', () => {
    const { td, scrollBy } = setup({}, 2);
    click($('[data-hk-next]'));
    expect(scrollBy).toHaveBeenLastCalledWith({ left: 100, behavior: 'smooth' });
    expect(current()).toBe(1);
    click($('[data-hk-prev]'));
    expect(current()).toBe(0);
    click($('[data-hk-prev]'));
    expect(current()).toBe(2);
    click($('[data-hk-next]'));
    expect(current()).toBe(0);
    click(dots()[1]!);
    expect(current()).toBe(1);
    td();
  });

  it('mirrors the scroll on a right-to-left page', () => {
    document.documentElement.setAttribute('dir', 'rtl');
    const { td, scrollBy } = setup({}, 2);
    const track = $('.sn-carousel-track');
    // in RTL the slides run leftwards from the track's right edge
    Array.from(track.children).forEach((s, i) => {
      (s as HTMLElement).getBoundingClientRect = () => ({ left: -i * 100, right: 100 - i * 100, top: 0, bottom: 0, width: 100, height: 0, x: 0, y: 0, toJSON() {} }) as DOMRect;
    });
    click($('[data-hk-next]'));
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -100, behavior: 'smooth' });
    document.documentElement.removeAttribute('dir');
    td();
  });

  it('stops at the ends without loop', () => {
    const { td } = setup({ loop: false }, 2);
    const prev = $('[data-hk-prev]') as HTMLButtonElement;
    const next = $('[data-hk-next]') as HTMLButtonElement;
    expect(prev.disabled).toBe(true);
    click(next);
    click(next);
    click(next);
    expect(current()).toBe(2);
    expect(next.disabled).toBe(true);
    expect(prev.disabled).toBe(false);
    td();
  });

  it('autoplays, holds while hovered, and the pause button stops and restarts it', () => {
    vi.useFakeTimers();
    const { td } = setup({ autoplay: true, interval: 3000 }, 2, true);
    const el = $('#c');
    const pause = $('[data-hk-pause]');
    expect($('.sn-carousel-track').getAttribute('aria-live')).toBe('off');
    vi.advanceTimersByTime(3000);
    expect(current()).toBe(1);
    el.dispatchEvent(new MouseEvent('mouseenter'));
    vi.advanceTimersByTime(9000);
    expect(current()).toBe(1);
    el.dispatchEvent(new MouseEvent('mouseleave'));
    click(pause);
    expect(el.classList.contains('sn-paused')).toBe(true);
    expect(pause.getAttribute('aria-label')).toBe('Play');
    expect($('.sn-carousel-track').getAttribute('aria-live')).toBe('polite');
    vi.advanceTimersByTime(9000);
    expect(current()).toBe(1);
    click(pause);
    expect(pause.getAttribute('aria-label')).toBe('Pause');
    vi.advanceTimersByTime(3000);
    expect(current()).toBe(2);
    td();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('never autoplays for reduced motion', () => {
    vi.useFakeTimers();
    const mm = vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    const { td } = setup({ autoplay: true }, 2, true);
    expect($('#c').classList.contains('sn-paused')).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    td();
    mm.mockRestore();
  });

  it('does nothing for a single slide', () => {
    document.body.innerHTML = `<section data-hk-controller="carousel" data-hk-config='${cfg()}'><div class="sn-carousel-track"><div>only</div></div><div class="sn-carousel-bar" hidden><div data-hk-dots></div></div></section>`;
    const td = startControllers(document.body, makeHost().host);
    expect(dots()).toHaveLength(0);
    expect($('.sn-carousel-bar').hasAttribute('hidden')).toBe(true);
    td();
  });
});
