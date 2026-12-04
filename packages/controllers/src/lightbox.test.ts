// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { startControllers } from './index';
import { makeHost } from './test-host';

const html = (cls = '', dir = '') => `<div ${dir}><div class="sn-gallery ${cls}" data-hk-controller="gallery" data-hk-product="P1">
 <div class="sn-gallery-main">
  <figure id="s0" data-hk-slide="0" data-hk-src="https://x.test/a.png"><a href="https://x.test/a.png" data-hk-zoom="0" id="z0"><img alt="Front"></a></figure>
  <figure id="s1" data-hk-slide="1" data-hk-src="https://x.test/b.png"><a href="https://x.test/b.png" data-hk-zoom="1" id="z1"><img alt="Back"></a></figure>
  <figure id="s2" data-hk-slide="2" data-hk-src="https://x.test/c.png"><a href="https://x.test/c.png" data-hk-zoom="2" id="z2"><img alt="Side"></a></figure></div>
 <dialog data-hk-lightbox><div><p class="sn-lightbox-count"></p><button type="button" data-hk-zoom-toggle aria-pressed="false">z</button><button type="button" data-hk-close id="close">x</button></div>
  <div class="sn-lightbox-stage"><img src="https://x.test/a.png" alt=""></div>
  <button type="button" data-hk-prev id="prev">p</button><button type="button" data-hk-next id="next">n</button></dialog></div></div>`;
const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
const click = (e: Element) => {
  const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
  e.dispatchEvent(ev);
  return ev;
};
const big = () => $('.sn-lightbox-stage img') as HTMLImageElement;
const key = (k: string) => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

describe('gallery full-screen zoom', () => {
  it('opens at the clicked image instead of following the link', () => {
    document.body.innerHTML = html();
    const td = startControllers(document.body, makeHost().host);
    const ev = click($('#z1 img'));
    expect(ev.defaultPrevented).toBe(true);
    expect($('dialog').hasAttribute('open')).toBe(true);
    expect(big().src).toBe('https://x.test/b.png');
    expect(big().alt).toBe('Back');
    expect($('.sn-lightbox-count').textContent).toBe('2 / 3');
    td();
  });
  it('moves with the buttons and the arrow keys, wrapping, and mirrored right to left', () => {
    document.body.innerHTML = html();
    let td = startControllers(document.body, makeHost().host);
    click($('#z0'));
    click($('#prev'));
    expect(big().src).toBe('https://x.test/c.png');
    click($('#next'));
    key('ArrowRight');
    expect(big().src).toBe('https://x.test/b.png');
    td();
    document.body.innerHTML = html('', 'dir="rtl"');
    td = startControllers(document.body, makeHost().host);
    click($('#z0'));
    key('ArrowLeft');
    expect(big().src).toBe('https://x.test/b.png');
    td();
  });
  it('toggles zoom from the button or the image and resets it on the next image', () => {
    document.body.innerHTML = html();
    const td = startControllers(document.body, makeHost().host);
    click($('#z0'));
    click($('[data-hk-zoom-toggle]'));
    expect($('.sn-lightbox-stage').classList.contains('sn-zoomed')).toBe(true);
    expect($('[data-hk-zoom-toggle]').getAttribute('aria-pressed')).toBe('true');
    click(big());
    expect($('.sn-lightbox-stage').classList.contains('sn-zoomed')).toBe(false);
    click(big());
    click($('#next'));
    expect($('.sn-lightbox-stage').classList.contains('sn-zoomed')).toBe(false);
    td();
  });
  it('closing leaves the gallery on the last image seen and gives focus back', () => {
    document.body.innerHTML = html();
    const td = startControllers(document.body, makeHost().host);
    $('#z0').focus();
    click($('#z0'));
    click($('#next'));
    click($('#next'));
    key('Escape');
    expect($('dialog').hasAttribute('open')).toBe(false);
    expect($('#s2').classList.contains('sn-active')).toBe(true);
    expect($('#s0').hasAttribute('hidden')).toBe(true);
    expect(document.activeElement).toBe($('#z0'));
    td();
  });
  it('works in a stacked gallery too', () => {
    document.body.innerHTML = html('sn-gallery-stacked');
    const td = startControllers(document.body, makeHost().host);
    click($('#z2'));
    expect(big().src).toBe('https://x.test/c.png');
    click($('#close'));
    expect($('dialog').hasAttribute('open')).toBe(false);
    expect($('#s0').hasAttribute('hidden')).toBe(false);
    td();
  });
});
