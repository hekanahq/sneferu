// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startControllers } from './index';
import { makeHost } from './test-host';

const html = (ends: string, opts = { hide: false, days: true, seconds: true }) => `
<div id="cd" role="timer" data-hk-controller="countdown" data-hk-config='{"ends":"${ends}","hide":${opts.hide}}'>
  <time>${opts.days ? '<span data-hk-unit="d">--</span>' : ''}<span data-hk-unit="h">--</span><span data-hk-unit="m">--</span>${opts.seconds ? '<span data-hk-unit="s">--</span>' : ''}</time>
  <p class="sn-countdown-ended" role="status" hidden>Ended</p></div>`;
const unit = (u: string) => document.querySelector(`[data-hk-unit="${u}"]`)?.textContent;
const setup = (ends: string, opts?: { hide: boolean; days: boolean; seconds: boolean }) => {
  document.body.innerHTML = html(ends, opts);
  return startControllers(document.body, makeHost().host);
};

describe('countdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('fills the boxes at once and ticks every second', () => {
    const td = setup('2026-12-03T12:30:05Z');
    expect([unit('d'), unit('h'), unit('m'), unit('s')]).toEqual(['02', '02', '30', '05']);
    vi.advanceTimersByTime(6000);
    expect([unit('d'), unit('h'), unit('m'), unit('s')]).toEqual(['02', '02', '29', '59']);
    td();
  });

  it('folds days into hours when the days box is left out', () => {
    const td = setup('2026-12-03T12:30:05Z', { hide: false, days: false, seconds: false });
    expect([unit('h'), unit('m')]).toEqual(['50', '30']);
    td();
  });

  it('shows the ended text at zero and stops', () => {
    const td = setup('2026-12-01T10:00:02Z');
    const ended = document.querySelector('.sn-countdown-ended')!;
    expect(ended.hasAttribute('hidden')).toBe(true);
    vi.advanceTimersByTime(3000);
    expect(unit('s')).toBe('00');
    expect(ended.hasAttribute('hidden')).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    td();
  });

  it('hides itself when asked, also when the time is already past', () => {
    const td = setup('2026-11-30T00:00:00Z', { hide: true, days: true, seconds: true });
    expect(document.getElementById('cd')!.hasAttribute('hidden')).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    td();
  });

  it('ignores a bad end time and stops its timer on teardown', () => {
    let td = setup('not a date');
    expect(unit('d')).toBe('--');
    td();
    td = setup('2027-01-01T00:00:00Z');
    expect(vi.getTimerCount()).toBe(1);
    td();
    expect(vi.getTimerCount()).toBe(0);
  });
});
