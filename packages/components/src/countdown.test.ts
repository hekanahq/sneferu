import { describe, it, expect } from 'vitest';
import { defaultUrl, type TagRenderContext } from '@hekana/sneferu-core';
import { countdownEnd, createDefaultRegistry } from './index';

const r = createDefaultRegistry();
const render = (props: Record<string, unknown>, locale: 'ar' | 'en' = 'en', t: (k: string) => string = (k) => k) => {
  const css: string[] = [];
  const c: TagRenderContext = { id: 'c1', css: (x) => css.push(x), controller: () => {}, data: {}, locale, dir: locale === 'ar' ? 'rtl' : 'ltr', t, renderChildren: () => '', url: (p) => defaultUrl(p, locale) };
  return { html: r.get('hk-countdown')!.render(props, c), css: css.join('\n') };
};

describe('countdownEnd', () => {
  it('reads a date, a local time and a time with an offset, always with seconds', () => {
    expect(countdownEnd('2026-12-31')).toBe('2026-12-31T00:00:00');
    expect(countdownEnd(' 2026-12-31T23:59 ')).toBe('2026-12-31T23:59:00');
    expect(countdownEnd('2026-12-31T23:59+02:00')).toBe('2026-12-31T23:59:00+02:00');
    expect(countdownEnd('2026-12-31T23:59:30Z')).toBe('2026-12-31T23:59:30Z');
  });
  it('rejects anything else', () => {
    for (const v of ['', 'tomorrow', '2026-13-01', '2026-12-32', '2026-12-31T24:00', '2026-12-31 23:59', '2026-12-31T23:59"><x>', 12, undefined, '2026-12-31T23:59+0200'])
      expect(countdownEnd(v), String(v)).toBeNull();
  });
});

describe('hk-countdown', () => {
  it('prints labelled boxes with dashes and hands the end time to the controller', () => {
    const { html, css } = render({ ends: '2026-12-31T23:59+02:00' });
    expect(html).toBe(
      '<div class="sn-c1 sn-countdown" role="timer" aria-label="Time left" data-hk-controller="countdown" data-hk-config="{&quot;ends&quot;:&quot;2026-12-31T23:59:00+02:00&quot;,&quot;hide&quot;:false}">'
      + '<time class="sn-countdown-units" datetime="2026-12-31T23:59:00+02:00">'
      + '<span class="sn-countdown-unit"><span class="sn-countdown-num" data-hk-unit="d">--</span><span class="sn-countdown-name">Days</span></span>'
      + '<span class="sn-countdown-unit"><span class="sn-countdown-num" data-hk-unit="h">--</span><span class="sn-countdown-name">Hours</span></span>'
      + '<span class="sn-countdown-unit"><span class="sn-countdown-num" data-hk-unit="m">--</span><span class="sn-countdown-name">Minutes</span></span>'
      + '<span class="sn-countdown-unit"><span class="sn-countdown-num" data-hk-unit="s">--</span><span class="sn-countdown-name">Seconds</span></span>'
      + '</time><p class="sn-countdown-ended" role="status" hidden>This offer has ended</p></div>',
    );
    expect(css).toContain('tabular-nums');
    expect(css).toContain('min-inline-size:3.5em');
  });
  it('drops days or seconds, speaks Arabic and takes the theme words first', () => {
    const { html } = render({ ends: '2026-12-31', showDays: false, showSeconds: false, hideWhenEnded: true, endedText: 'خلص <العرض>' }, 'ar', (k) => (k === 'countdown_hours' ? 'ساعات' : k));
    expect(html).not.toContain('data-hk-unit="d"');
    expect(html).not.toContain('data-hk-unit="s"');
    expect(html).toContain('>ساعات<');
    expect(html).toContain('>دقيقة<');
    expect(html).toContain('aria-label="الوقت المتبقي"');
    expect(html).toContain('&quot;hide&quot;:true');
    expect(html).toContain('hidden>خلص &lt;العرض&gt;</p>');
  });
  it('prints nothing without a valid end time', () => {
    expect(render({}).html).toBe('');
    expect(render({ ends: 'soon' }).html).toBe('');
  });
});
