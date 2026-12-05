import { describe, it, expect } from 'vitest';
import { parseExpr } from '@hekana/sneferu-compiler';
import { FILTERS, FILTER_CAPS, FILTER_EXAMPLE_SCOPE, FILTER_REFERENCE, toStr, type FilterName } from '@hekana/sneferu-core';
import { evaluate, FILTER_IMPLS, type RenderContext } from '@hekana/sneferu-runtime';
import { renderBoth, renderSnippet } from './liquid-fixture';
import { sampleContext } from './sample-data';

const NOW = Date.UTC(2026, 9, 4, 15, 30, 0); // Sunday 4 October 2026
const ctxOf = (locale: 'ar' | 'en', over: Partial<RenderContext> = {}): RenderContext => ({ ...sampleContext(locale, {}, 'ar'), currency: 'EGP', now: NOW, store: {}, ...over });
const show = (v: unknown): string => (typeof v === 'object' && v !== null ? JSON.stringify(v) : toStr(v));
const run = (expr: string, locale: 'ar' | 'en' = 'en', scope: Record<string, unknown> = FILTER_EXAMPLE_SCOPE) => {
  const p = parseExpr(expr);
  if (!p.expr) throw new Error(`${expr}: ${p.error}`);
  return show(evaluate(p.expr, scope, ctxOf(locale)));
};

describe('filter reference', () => {
  it('has an entry for every filter and nothing else', () => {
    expect(Object.keys(FILTER_REFERENCE).sort()).toEqual([...FILTERS].sort());
    for (const name of FILTERS) expect(FILTER_IMPLS[name], name).toBeTypeOf('function');
  });
  it('every documented example renders exactly as written (English, EGP)', () => {
    for (const [name, d] of Object.entries(FILTER_REFERENCE)) {
      for (const [expr, out] of d.examples) expect(run(expr), `${name}: ${expr}`).toBe(out);
    }
  });
  it('every filter has an example, except the ones that need host data', () => {
    const without = Object.entries(FILTER_REFERENCE).filter(([, d]) => d.examples.length === 0).map(([n]) => n).sort();
    expect(without).toEqual(['img', 'tag_values']);
  });
});

describe('math', () => {
  it('computes the saving a theme wants to print', () => {
    const body = '{{ product.compare_at | minus: product.price | times: 100 | divided_by: product.compare_at | round }}%';
    const store = { product: { price: 45000, compare_at: 60000 } };
    expect(renderBoth(body.replace(/product\./g, 'store.product.'), { store })).toBe('25%');
  });
  it('is total: bad input gives an empty string, never NaN or Infinity', () => {
    for (const e of ["'x' | plus: 1", '1 | plus: nil', '1 | divided_by: 0', '1 | modulo: 0', "'abc' | round", 'nil | floor', "'1e999' | plus: 1", '5 | round: 99', '5 | round: -1']) expect(run(e), e).toBe('');
  });
  it('accepts numeric strings and avoids float noise', () => {
    expect(run("'2' | plus: '3'")).toBe('5');
    expect(run('0.1 | plus: 0.2')).toBe('0.3');
  });
  it('rounds half away from zero', () => {
    expect(run('-2.5 | round')).toBe('-3');
    expect(run('2.675 | round: 2')).toBe('2.68');
  });
});

describe('strings', () => {
  it('handleize keeps Arabic letters and drops diacritics', () => {
    expect(run("'قهوة مُحمَّصة طازجة' | handleize")).toBe('قهوة-محمصة-طازجة');
  });
  it('strip_html never lets markup through and drops script and style bodies', () => {
    expect(run("'<script>alert(1)</script>ok<style>a{}</style><!-- x --><b>!</b>' | strip_html")).toBe('ok!');
  });
  it('printing newline_to_br stays escaped', () => {
    const out = renderBoth('{{ store.text | newline_to_br }}', { store: { text: 'a\nb' } });
    expect(out).toBe('a&lt;br&gt;\nb');
  });
  it('output of every string filter is escaped when printed', () => {
    expect(renderBoth('{{ store.t | append: "<i>" | replace: "x", "<b>" }}', { store: { t: 'xx' } })).toBe('&lt;b&gt;&lt;b&gt;&lt;i&gt;');
  });
  it('slice, split and url_encode never throw on odd input', () => {
    expect(run("'a\ud800b' | url_encode")).toBe('');
    expect(run('nil | split: ","')).toBe('[]');
    expect(run("'abc' | slice: 'x'")).toBe('');
  });
});

describe('arrays', () => {
  const items = [{ n: 'b', v: 2 }, { n: 'a', v: 10 }, { n: 'c' }, { n: 'a', v: 1 }];
  it('sort is numeric, stable, with missing values last', () => {
    expect(run("items | sort: 'v' | map: 'n' | join: ''", 'en', { items })).toBe('abac');
  });
  it('sort_natural compares numbers by value', () => {
    expect(run("'item10,item2,Item1' | split: ',' | sort_natural | join: ' '")).toBe('Item1 item2 item10');
  });
  it('map, where and sum read own properties only', () => {
    const evil = [JSON.parse('{"__proto__": {"x": 1}, "constructor": "no", "n": 1}')];
    expect(run("evil | map: '__proto__' | compact | size", 'en', { evil })).toBe('0');
    expect(run("evil | map: 'constructor' | compact | size", 'en', { evil })).toBe('0');
    expect(run("evil | where: 'toString' | size", 'en', { evil })).toBe('0');
    expect(run("evil | sum: 'n'", 'en', { evil })).toBe('1');
  });
  it('a dotted path reaches into nested objects', () => {
    expect(run("items | map: 'a.b' | join: ','", 'en', { items: [{ a: { b: 1 } }, { a: { b: 2 } }] })).toBe('1,2');
  });
});

describe('caps', () => {
  const big = 'x'.repeat(FILTER_CAPS.string * 3);
  it('strings are cut at 10 KB, whatever the filter', () => {
    for (const e of ['big | append: big', 'big | prepend: big', "big | replace: 'x', 'yyyy'", "big | remove: 'q'", 'big | strip', 'big | capitalize', 'big | strip_html']) {
      expect(run(e, 'en', { big }).length, e).toBeLessThanOrEqual(FILTER_CAPS.string);
    }
  });
  it('a replace that would explode stops at the cap', () => {
    const many = 'a'.repeat(FILTER_CAPS.string);
    expect(run("many | replace: 'a', big", 'en', { many, big: 'y'.repeat(FILTER_CAPS.string) }).length).toBeLessThanOrEqual(FILTER_CAPS.string);
  });
  it('arrays are cut at 250 items and split at 250 parts', () => {
    const list = Array.from({ length: 1000 }, (_, i) => i);
    expect(run('list | reverse | size', 'en', { list })).toBe('250');
    expect(run('list | concat: list | size', 'en', { list })).toBe('250');
    expect(run("(',' | append: ',') | size", 'en', {})).toBe('2');
    expect(run("csv | split: ',' | size", 'en', { csv: Array.from({ length: 1000 }, () => 'a').join(',') })).toBe(String(FILTER_CAPS.parts));
  });
});

describe('totality', () => {
  const weird: unknown[] = [undefined, null, NaN, Infinity, -Infinity, 0, -1, 1e308, '', ' ', 'x', 'x'.repeat(20_000), '%', '\ud800', true, false, {}, [], [1, 'a', null, undefined, NaN], { a: 1 }, () => 1, Symbol.iterator.toString()];
  it('no filter throws or returns NaN / Infinity for any input or argument', () => {
    const c = ctxOf('ar');
    for (const name of FILTERS as readonly FilterName[]) {
      if (name === 'img' || name === 'default' || name === 'first' || name === 'last') continue; // host-supplied, or they hand back the value they were given
      for (const input of weird) {
        for (const arg of weird.slice(0, 12)) {
          let out: unknown;
          expect(() => { out = FILTER_IMPLS[name](input, [arg, arg], c); }, `${name}(${String(input).slice(0, 10)}, ${String(arg).slice(0, 10)})`).not.toThrow();
          if (typeof out === 'number') expect(Number.isFinite(out), name).toBe(true);
          if (typeof out === 'string') expect(out.length, name).toBeLessThanOrEqual(FILTER_CAPS.string + 64);
          if (Array.isArray(out)) expect(out.length, name).toBeLessThanOrEqual(FILTER_CAPS.array);
        }
      }
    }
  });
});

describe('money', () => {
  it('speaks the page language and keeps the code explicit where asked', () => {
    expect(run('129000 | money', 'en')).toBe('EGP 1,290.00');
    expect(run('129000 | money', 'ar')).toBe('1,290.00 ج.م');
    expect(run('129000 | money_without_currency', 'ar')).toBe('1,290.00');
    expect(run('129000 | money_with_currency', 'ar')).toBe('1,290.00 EGP');
    expect(run('129000 | money_without_trailing_zeros', 'ar')).toBe('1,290 ج.م');
    expect(run("1290 | money_without_currency: 'decimal', 'major'", 'en')).toBe('1,290.00');
  });
  it('is empty for anything that is not a number', () => {
    expect(run("'x' | money_with_currency")).toBe('');
    expect(run('nil | money_without_currency')).toBe('');
  });
});

describe('date', () => {
  it('formats with strftime in both languages, with Western digits', () => {
    expect(run("'2026-10-04T15:30:00Z' | date: '%A %-d %B %Y, %H:%M'", 'en')).toBe('Sunday 4 October 2026, 15:30');
    expect(run("'2026-10-04T15:30:00Z' | date: '%A %-d %B %Y, %H:%M'", 'ar')).toBe('الأحد 4 أكتوبر 2026, 15:30');
    expect(run("'2026-03-01' | date: '%d %b %y'", 'ar')).toBe('01 مارس 26');
    expect(run("'2026-10-04T15:30:00Z' | date: '%I:%M %p'", 'ar')).toBe('03:30 م');
  });
  it("'now' reads the clock, which a context can pin", () => {
    expect(run("'now' | date: '%F %T'")).toBe('2026-10-04 15:30:00');
    expect(run("'today' | date: '%Y'")).toBe('2026');
  });
  it('accepts epoch seconds and milliseconds', () => {
    expect(run("1790000000 | date: '%F'")).toBe('2026-09-21');
    expect(run("1790000000000 | date: '%F'")).toBe('2026-09-21');
    expect(run("'1790000000' | date: '%F'")).toBe('2026-09-21');
  });
  it("honours the store's time zone", () => {
    const c = ctxOf('en', { store: { timezone: 'Africa/Cairo' } });
    const p = parseExpr("'2026-10-04T23:30:00Z' | date: '%F %R %z'").expr!;
    expect(evaluate(p, {}, c)).toBe('2026-10-05 02:30 +0300');
    const bad = ctxOf('en', { store: { timezone: 'Mars/Base' } });
    expect(evaluate(p, {}, bad)).toBe('2026-10-04 23:30 +0000');
  });
  it('is empty for a date it cannot read and prints unknown directives as written', () => {
    expect(run("'not a date' | date: '%Y'")).toBe('');
    expect(run("nil | date")).toBe('');
    expect(run("'2026-01-02' | date: '%Q %%'")).toBe('%Q %');
  });
  it('without a format it keeps the long date', () => {
    expect(run("'2026-10-10' | date", 'en')).toBe('10 October 2026');
    expect(run("'2026-10-10' | date", 'ar')).toBe('10 أكتوبر 2026');
  });
});

describe('golden render, rtl and ltr', () => {
  const store = { products: [{ title: 'Cap', price: 30000, available: true }, { title: 'Bag', price: 45000, available: false }, { title: 'Mug', price: 15000, available: true }] };
  it('filters on a loop source render the same markup in both directions', () => {
    const tpl = "{% for p in store.products | where: 'available' | sort: 'price' %}<i>{{ p.title | upcase }} {{ p.price | divided_by: 100 | round }}</i>{% endfor %}";
    expect(renderBoth(tpl, { store })).toBe('<i>MUG 150</i><i>CAP 300</i>');
  });
  it('money and dates follow the page language', () => {
    const tpl = "{{ 129000 | money }} | {{ 'now' | date: '%d %B %Y' }} | {{ 129000 | money_with_currency }}";
    const opts = { now: NOW };
    const ar = renderSnippet(tpl, 'ar', opts);
    const en = renderSnippet(tpl, 'en', opts);
    expect([ar.dir, en.dir]).toEqual(['rtl', 'ltr']);
    expect(ar.html).toBe('1,290.00 ج.م | 04 أكتوبر 2026 | 1,290.00 EGP');
    expect(en.html).toBe('EGP 1,290.00 | 04 October 2026 | 1,290.00 EGP');
    expect([...ar.render, ...en.render, ...ar.compile, ...en.compile]).toEqual([]);
  });
  it('an unknown filter is still a compile error', () => {
    expect(renderSnippet('{{ 1 | nope }}', 'en').compile.map((d) => d.code)).toContain('SN1105');
  });
});
