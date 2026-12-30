// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { startControllers } from './index';
import { makeHost } from './test-host';

const html = (dir = '') => `<div ${dir} id="wrap"><div data-hk-controller="gallery" data-hk-product="P1">
 <div class="sn-gallery-main">
  <figure id="s0" data-hk-slide="0" data-hk-src="https://x.test/a.png"></figure>
  <figure id="s1" data-hk-slide="1" data-hk-src="https://x.test/b.png"></figure>
  <figure id="s2" data-hk-slide="2" data-hk-src="https://x.test/c.png"></figure></div>
 <ul><li><a href="#s0" data-hk-thumb="0" aria-current="true">1</a></li><li><a href="#s1" data-hk-thumb="1">2</a></li><li><a href="#s2" data-hk-thumb="2">3</a></li></ul></div></div>`;
const slide = (i: number) => document.getElementById('s' + i)!;
const thumb = (i: number) => document.querySelector<HTMLElement>(`[data-hk-thumb="${i}"]`)!;
const arrow = (i: number, k: string) => thumb(i).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const active = () => [0, 1, 2].filter((i) => slide(i).classList.contains('sn-active'));

describe('gallery', () => {
  it('starts on slide 0 with others hidden', () => {
    document.body.innerHTML = html();
    const td = startControllers(document.body, makeHost().host);
    expect(active()).toEqual([0]);
    expect(slide(0).hasAttribute('hidden')).toBe(false);
    expect(slide(1).hasAttribute('hidden')).toBe(true);
    td();
  });
  it('thumb click shows slide and moves aria-current, preventing navigation', () => {
    document.body.innerHTML = html();
    const td = startControllers(document.body, makeHost().host);
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
    thumb(2).dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(active()).toEqual([2]);
    expect(thumb(2).getAttribute('aria-current')).toBe('true');
    expect(thumb(0).hasAttribute('aria-current')).toBe(false);
    td();
  });
  it('arrow keys move by DOM order in ltr and reverse in rtl, clamped', () => {
    document.body.innerHTML = html();
    let td = startControllers(document.body, makeHost().host);
    arrow(0, 'ArrowRight');
    expect(active()).toEqual([1]);
    expect(document.activeElement).toBe(thumb(1));
    arrow(1, 'ArrowLeft');
    arrow(0, 'ArrowLeft');
    expect(active()).toEqual([0]);
    td();
    document.body.innerHTML = html('dir="rtl"');
    td = startControllers(document.body, makeHost().host);
    arrow(0, 'ArrowLeft');
    expect(active()).toEqual([1]);
    arrow(1, 'ArrowRight');
    expect(active()).toEqual([0]);
    td();
  });
  it('hk:variant-change with a matching image shows that slide; others ignored', () => {
    document.body.innerHTML = html();
    const td = startControllers(document.body, makeHost().host);
    const fire = (detail: unknown) => thumb(0).dispatchEvent(new CustomEvent('hk:variant-change', { bubbles: true, detail }));
    fire({ productId: 'P1', variant: { image: 'https://x.test/c.png' } });
    expect(active()).toEqual([2]);
    fire({ productId: 'P1', variant: { image: 'https://x.test/none.png' } });
    expect(active()).toEqual([2]);
    fire({ productId: 'P9', variant: { image: 'https://x.test/b.png' } });
    expect(active()).toEqual([2]);
    td();
  });
});

describe('gallery follows the variant image', () => {
  const withImg = (h: string) => h.replace(/><\/figure>/g, '><img src="https://x.test/img.png"></figure>');
  const image = (src: string, productId = 'P1') =>
    document.getElementById('wrap')!.dispatchEvent(new CustomEvent('hk:variant-image', { bubbles: true, detail: { productId, image: src } }));
  it('jumps to the slide with that photo, matching a different size or origin of the same file', () => {
    document.body.innerHTML = withImg(html());
    const td = startControllers(document.body, makeHost().host);
    image('https://x.test/c.png');
    expect(active()).toEqual([2]);
    expect(thumb(2).getAttribute('aria-current')).toBe('true');
    image('https://cdn.test/b.webp');
    expect(active()).toEqual([1]);
    td();
  });
  it('shows a photo the gallery does not list as one extra slide and replaces it next time', () => {
    document.body.innerHTML = withImg(html());
    const td = startControllers(document.body, makeHost().host);
    image('https://x.test/new1.png');
    const extra = () => Array.from(document.querySelectorAll<HTMLElement>('[data-hk-extra]'));
    expect(extra().length).toBe(1);
    expect(extra()[0]!.classList.contains('sn-active')).toBe(true);
    expect(active()).toEqual([]);
    image('https://x.test/new2.png');
    expect(extra().length).toBe(1);
    expect(extra()[0]!.getAttribute('data-hk-src')).toBe('https://x.test/new2.png');
    image('https://x.test/a.png');
    expect(active()).toEqual([0]);
    td();
  });
  it('ignores another product and the legacy change event still works', () => {
    document.body.innerHTML = withImg(html());
    const td = startControllers(document.body, makeHost().host);
    image('https://x.test/c.png', 'P2');
    expect(active()).toEqual([0]);
    document.getElementById('wrap')!.dispatchEvent(new CustomEvent('hk:variant-change', { bubbles: true, detail: { productId: 'P1', variant: { image: 'https://x.test/b.png' } } }));
    expect(active()).toEqual([1]);
    td();
  });
  it('a stacked gallery scrolls to the photo instead of hiding the others', () => {
    document.body.innerHTML = withImg(html()).replace('data-hk-controller="gallery"', 'class="sn-gallery-stacked" data-hk-controller="gallery"');
    const td = startControllers(document.body, makeHost().host);
    let scrolled = '';
    slide(2).scrollIntoView = () => { scrolled = slide(2).id; };
    image('https://x.test/c.png');
    expect(scrolled).toBe('s2');
    expect(slide(1).hasAttribute('hidden')).toBe(false);
    td();
  });

  describe('reveal on a tap', () => {
    const fire = (user?: boolean) => document.getElementById('wrap')!.dispatchEvent(new CustomEvent('hk:variant-image', { bubbles: true, detail: { productId: 'P1', image: 'https://x.test/c.png', user } }));
    const setup = (top: number, bottom: number) => {
      document.body.innerHTML = withImg(html());
      const td = startControllers(document.body, makeHost().host);
      const g = document.querySelector<HTMLElement>('[data-hk-controller="gallery"]')!;
      g.getBoundingClientRect = () => ({ top, bottom, height: bottom - top, left: 0, right: 300, width: 300, x: 0, y: top, toJSON() {} }) as DOMRect;
      let n = 0;
      g.scrollIntoView = () => { n++; };
      return { td, count: () => n };
    };
    it('scrolls the gallery into view when a tap changes the photo and the gallery is off screen', () => {
      const { td, count } = setup(-900, -100);
      fire(true);
      expect(active()).toEqual([2]);
      expect(count()).toBe(1);
      td();
    });
    it('does not scroll when the gallery is already on screen, on the first-load announce, or when the photo is unchanged', () => {
      const a = setup(0, 400);
      fire(true);
      expect(a.count()).toBe(0);
      a.td();
      const b = setup(-900, -100);
      fire(false);
      expect(active()).toEqual([2]);
      expect(b.count()).toBe(0);
      fire(true);
      expect(b.count()).toBe(0);
      b.td();
    });
  });
});

describe('gallery with a video', () => {
  const withVideo = (layout = '') => `<div id="wrap"><div class="${layout}" data-hk-controller="gallery" data-hk-product="P1">
 <div class="sn-gallery-main">
  <figure id="v0" data-hk-slide="0" data-hk-src="https://x.test/a.png"><a data-hk-zoom="0" href="https://x.test/a.png"><img src="https://x.test/a.png"></a></figure>
  <figure id="v1" data-hk-slide="1" data-hk-src="https://x.test/b.png"><a data-hk-zoom="1" href="https://x.test/b.png"><img src="https://x.test/b.png"></a></figure>
  <figure id="v2" data-hk-slide="2" data-hk-video><video src="https://x.test/a.mp4"></video></figure></div>
 <ul><li><a href="#v0" data-hk-thumb="0" aria-current="true">1</a></li><li><a href="#v1" data-hk-thumb="1">2</a></li><li><a href="#v2" data-hk-thumb="2">3</a></li></ul>
 <dialog data-hk-lightbox><p class="sn-lightbox-count"></p><button data-hk-prev></button><button data-hk-next></button><div><div class="sn-lightbox-stage"><img alt=""></div></div></dialog></div></div>`;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
  const click = (s: string) => $(s).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  const image = (url: string) => $('#v0').dispatchEvent(new CustomEvent('hk:variant-change', { bubbles: true, detail: { productId: 'P1', variant: { image: url } } }));
  const start = (layout = '') => {
    document.body.innerHTML = withVideo(layout);
    let paused = 0;
    $<HTMLVideoElement>('video').pause = () => { paused++; };
    return { td: startControllers(document.body, makeHost().host), paused: () => paused };
  };

  it('opens from its thumbnail and pauses when left, by thumbnail, arrow or variant photo', () => {
    const { td, paused } = start();
    click('[data-hk-thumb="2"]');
    expect($('#v2').classList.contains('sn-active')).toBe(true);
    const before = paused();
    click('[data-hk-thumb="0"]');
    expect(paused()).toBe(before + 1);
    click('[data-hk-thumb="2"]');
    $('[data-hk-thumb="2"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
    expect($('#v1').classList.contains('sn-active')).toBe(true);
    expect(paused()).toBe(before + 2);
    click('[data-hk-thumb="2"]');
    image('https://x.test/a.png');
    expect($('#v0').classList.contains('sn-active')).toBe(true);
    expect(paused()).toBe(before + 3);
    td();
  });

  it('is not part of the full-screen view, including after a variant photo from outside the gallery', () => {
    const { td } = start();
    image('https://x.test/z.png');
    const extra = $('[data-hk-extra]');
    expect(extra.nextElementSibling).toBe($('#v2'));
    expect(document.querySelector('[data-hk-thumb][aria-current]')).toBeNull();
    click('[data-hk-extra] [data-hk-zoom]');
    expect($('.sn-lightbox-count').textContent).toBe('3 / 3');
    expect($<HTMLImageElement>('.sn-lightbox-stage img').src).toBe('https://x.test/z.png');
    click('[data-hk-next]');
    expect($('.sn-lightbox-count').textContent).toBe('1 / 3');
    click('[data-hk-prev]');
    $('dialog').dispatchEvent(new Event('close'));
    expect(extra.classList.contains('sn-active')).toBe(true);
    td();
  });
});
