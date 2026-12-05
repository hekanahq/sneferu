// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { EDITOR_EVENTS, installEditorHooks } from './editor-hooks';
import { installThemeApi } from './theme-api';
import { startControllers } from './index';
import { makeHost } from './test-host';

const msg = (over: Record<string, unknown>) => ({ tag: 'hk:editor', dir: 'from-editor', ...over });
const sel = (section: string, block?: string) => msg({ type: 'select', node: { section, ...(block ? { block } : {}) } });
const page = `<div data-hk-section="s1"><div data-hk-block="b1">one</div><div data-hk-block="b2">two</div></div><div data-hk-section="s2"><div data-hk-block="b3">x</div></div>`;
const frame = {} as Window;
let log: string[] = [];
let off: () => void = () => {};

function setup() {
  document.body.innerHTML = page;
  log = [];
  for (const name of EDITOR_EVENTS) document.addEventListener(name, (e) => {
    const t = e.target as HTMLElement;
    log.push(`${name.slice(3)}:${t.getAttribute('data-hk-block') ?? t.getAttribute('data-hk-section')}:${JSON.stringify((e as CustomEvent).detail)}`);
  });
  off = installEditorHooks(window as never, frame);
}
const send = (data: unknown, source: unknown = frame) => window.dispatchEvent(new MessageEvent('message', { data, source: source as Window }));
afterEach(() => off());

describe('editor hooks', () => {
  it('fires select and deselect on the section and the block, in order', () => {
    setup();
    send(sel('s1', 'b1'));
    send(sel('s1', 'b2'));
    send(sel('s2'));
    send(msg({ type: 'clear' }));
    expect(log).toEqual([
      'section-select:s1:{"sectionId":"s1"}',
      'block-select:b1:{"sectionId":"s1","blockId":"b1"}',
      'block-deselect:b1:{"sectionId":"s1","blockId":"b1"}',
      'block-select:b2:{"sectionId":"s1","blockId":"b2"}',
      'block-deselect:b2:{"sectionId":"s1","blockId":"b2"}',
      'section-deselect:s1:{"sectionId":"s1"}',
      'section-select:s2:{"sectionId":"s2"}',
      'section-deselect:s2:{"sectionId":"s2"}',
    ]);
  });
  it('ignores messages from any other window, malformed messages and unsafe ids', () => {
    setup();
    send(sel('s1'), {});
    send(sel('s1'), null);
    send({ tag: 'other', dir: 'from-editor', type: 'select', node: { section: 's1' } });
    send(msg({ type: 'select', node: { section: 's1"] , [x' } }));
    send(msg({ type: 'select', node: { section: 's1', block: 5 } }));
    send('select');
    expect(log).toEqual([]);
  });
  it('does nothing without a parent window (a live storefront) and stops after dispose', () => {
    document.body.innerHTML = page;
    let n = 0;
    document.addEventListener('hk:section-select', () => n++);
    const noop = installEditorHooks(window as never, null);
    window.dispatchEvent(new MessageEvent('message', { data: sel('s1'), source: null }));
    noop();
    expect(n).toBe(0);
    off = installEditorHooks(window as never, frame);
    off();
    send(sel('s1'));
    expect(n).toBe(0);
  });
  it('reaches theme code through window.hekana.on', () => {
    setup();
    const { host } = makeHost();
    const h = installThemeApi({ win: window as never, host });
    const seen: string[] = [];
    (window as never as { hekana: { on(t: string, f: (d: { id: string; sectionId?: string }) => void): void } }).hekana.on('block:select', (d) => seen.push(`${d.sectionId}/${d.id}`));
    (window as never as { hekana: { on(t: string, f: (d: { id: string }) => void): void } }).hekana.on('section:deselect', (d) => seen.push(`off:${d.id}`));
    send(sel('s1', 'b2'));
    send(msg({ type: 'clear' }));
    expect(seen).toEqual(['s1/b2', 'off:s1']);
    h.dispose();
  });
  it('a selected block shows its slide in a carousel and pauses autoplay', () => {
    document.body.innerHTML = `<div data-hk-section="s1"><section data-hk-controller="carousel" data-hk-config='{"loop":true,"autoplay":true,"interval":5000,"slide":"S"}'><div class="sn-carousel-track">`
      + [0, 1, 2].map((i) => `<div data-hk-block="b${i}">S${i}</div>`).join('') + `</div><div class="sn-carousel-bar" hidden><button data-hk-prev></button><div data-hk-dots></div><button data-hk-next></button></div></section></div>`;
    const track = document.querySelector<HTMLElement>('.sn-carousel-track')!;
    (track as unknown as { scrollBy: unknown }).scrollBy = () => {};
    const td = startControllers(document.body, makeHost().host);
    off = installEditorHooks(window as never, frame);
    send(sel('s1', 'b2'));
    expect(document.querySelectorAll('[data-hk-dots] button')[2]!.getAttribute('aria-current')).toBe('true');
    expect(track.getAttribute('aria-live')).toBe('polite');
    send(msg({ type: 'clear' }));
    td();
  });
});
