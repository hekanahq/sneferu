// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { startControllers } from './index';
import { makeHost } from './test-host';

const html = `<header><div data-hk-controller="menu-drawer"><button type="button" class="sn-menu-toggle" aria-expanded="false" aria-controls="m">Menu</button>
<dialog id="m" class="sn-menu-panel"><button type="button" data-hk-close id="close">x</button><a href="#a" id="a">A</a><a href="/b" id="b">B</a></dialog></div></header>`;
const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
const click = (e: Element) => e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
const key = (k: string, shiftKey = false) => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true, cancelable: true }));

describe('menu-drawer', () => {
  it('opens from the button, traps Tab, and Escape closes it back to the button', () => {
    document.body.innerHTML = html;
    const td = startControllers(document.body, makeHost().host);
    const btn = $('.sn-menu-toggle');
    btn.focus();
    click(btn);
    expect($('dialog').hasAttribute('open')).toBe(true);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe($('#close'));
    $('#b').focus();
    key('Tab');
    expect(document.activeElement).toBe($('#close'));
    key('Tab', true);
    expect(document.activeElement).toBe($('#b'));
    key('Escape');
    expect($('dialog').hasAttribute('open')).toBe(false);
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(btn);
    td();
  });
  it('closes when a link inside is followed, or on the close button', () => {
    document.body.innerHTML = html;
    const td = startControllers(document.body, makeHost().host);
    click($('.sn-menu-toggle'));
    click($('#a'));
    expect($('dialog').hasAttribute('open')).toBe(false);
    click($('.sn-menu-toggle'));
    click($('#close'));
    expect($('dialog').hasAttribute('open')).toBe(false);
    td();
  });
  it('teardown closes it and removes the listeners', () => {
    document.body.innerHTML = html;
    const td = startControllers(document.body, makeHost().host);
    click($('.sn-menu-toggle'));
    td();
    expect($('dialog').hasAttribute('open')).toBe(false);
    click($('.sn-menu-toggle'));
    expect($('dialog').hasAttribute('open')).toBe(false);
  });
});
