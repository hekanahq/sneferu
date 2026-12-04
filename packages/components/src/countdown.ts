import { escapeAttr, escapeText, jsonAttr, toStr, type HkTag } from '@hekana/sneferu-core';
import { passthrough } from './attrs';
import { str } from './strings';

const L = (ar: string, en: string) => ({ ar, en });

/** The words `hk-countdown` prints; a theme's locale files can override each key. */
export const COUNTDOWN_STRINGS: Record<string, { ar: string; en: string }> = {
  countdown_label: L('الوقت المتبقي', 'Time left'),
  countdown_days: L('يوم', 'Days'),
  countdown_hours: L('ساعة', 'Hours'),
  countdown_minutes: L('دقيقة', 'Minutes'),
  countdown_seconds: L('ثانية', 'Seconds'),
  countdown_ended: L('انتهى العرض', 'This offer has ended'),
};

/** `2026-12-31`, `2026-12-31T23:59`, `2026-12-31T23:59:59`, each with an optional `Z` or `+02:00`. */
const WHEN = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:\d{2})?)?$/;

/**
 * The end time as the controller reads it (always with seconds), or null. A date alone means the
 * midnight that starts it. Without an offset the time is the shopper's own clock; with `Z` or
 * `+02:00` it is one moment everywhere.
 */
export function countdownEnd(v: unknown): string | null {
  const s = toStr(v).trim();
  const m = WHEN.exec(s);
  if (!m) return null;
  const [, , mo, d, h = '00', mi = '00', se = '00'] = m;
  if (+mo! < 1 || +mo! > 12 || +d! < 1 || +d! > 31 || +h > 23 || +mi > 59 || +se > 59) return null;
  const iso = m[4] === undefined ? `${s}T00:00:00` : m[6] === undefined ? s.replace(/(T\d{2}:\d{2})/, '$1:00') : s;
  return Number.isFinite(Date.parse(iso)) ? iso : null;
}

const UNITS = [['d', 'days', 'showDays'], ['h', 'hours', null], ['m', 'minutes', null], ['s', 'seconds', 'showSeconds']] as const;

/**
 * A countdown to an end time. The page prints the boxes with dashes; the platform script fills in
 * the days, hours, minutes and seconds every second, and shows the ended text (or hides the
 * countdown) when the time is up. Themes cannot run JavaScript, so this is how a theme counts down.
 */
export const hkCountdown: HkTag = {
  name: 'hk-countdown', version: 1, category: 'ui',
  props: {
    ends: { type: 'text', label: L('ينتهي في (مثال 2026-12-31T23:59+02:00)', 'Ends at (e.g. 2026-12-31T23:59+02:00)'), required: true },
    label: { type: 'text', label: L('الوصف لقارئ الشاشة', 'Label for screen readers'), maxLength: 120, default: '' },
    endedText: { type: 'text', label: L('النص بعد الانتهاء', 'Text when it ends'), maxLength: 120, default: '' },
    hideWhenEnded: { type: 'boolean', label: L('إخفاء بعد الانتهاء', 'Hide when it ends'), default: false },
    showDays: { type: 'boolean', label: L('إظهار الأيام', 'Show days'), default: true },
    showSeconds: { type: 'boolean', label: L('إظهار الثواني', 'Show seconds'), default: true },
  },
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: '*', controller: 'countdown',
  strings: COUNTDOWN_STRINGS,
  editor: { label: L('عداد تنازلي', 'Countdown timer'), group: 'ui', insertable: true },
  a11y: { labelProp: 'label' },
  render(p, c) {
    const ends = countdownEnd(p.ends);
    if (!ends) return '';
    const s = `.sn-${c.id}`;
    c.css(`${s}{display:flex;flex-wrap:wrap;align-items:flex-start;gap:var(--hk-space-3,12px)}`);
    c.css(`${s} .sn-countdown-units{display:contents}`);
    c.css(`${s} .sn-countdown-unit{display:flex;flex-direction:column;align-items:center;min-inline-size:3.5em}`);
    c.css(`${s} .sn-countdown-num{font-size:1.75em;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums}`);
    c.css(`${s} .sn-countdown-name{font-size:.8em}`);
    c.css(`${s} .sn-countdown-ended{margin:0;flex-basis:100%}`);
    const t = (k: string) => str(c, k, COUNTDOWN_STRINGS);
    const text = (v: unknown) => toStr(v).trim().slice(0, 120);
    const label = text(p.label) || t('countdown_label');
    const units = UNITS.filter(([, , flag]) => flag === null || p[flag] !== false)
      .map(([u, name]) => `<span class="sn-countdown-unit"><span class="sn-countdown-num" data-hk-unit="${u}">--</span><span class="sn-countdown-name">${escapeText(t(`countdown_${name}`))}</span></span>`)
      .join('');
    const x = passthrough(p, true);
    return `<div class="sn-${c.id} sn-countdown${x.cls}"${x.attrs} role="timer" aria-label="${escapeAttr(label)}" data-hk-controller="countdown" data-hk-config="${jsonAttr({ ends, hide: p.hideWhenEnded === true })}">`
      + `<time class="sn-countdown-units" datetime="${escapeAttr(ends)}">${units}</time>`
      + `<p class="sn-countdown-ended" role="status" hidden>${escapeText(text(p.endedText) || t('countdown_ended'))}</p>`
      + '</div>';
  },
};
