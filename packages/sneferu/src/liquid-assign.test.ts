import { describe, it, expect } from 'vitest';
import { compileSnippet, renderBoth, renderSnippet } from './liquid-fixture';

const store = { items: [1, 2, 3, 4], names: ['a', 'b'], price: 45000, title: 'Linen shirt' };
const r = (body: string, opts: Parameters<typeof renderBoth>[1] = {}) => renderBoth(body, { ...opts, store: { ...store, ...(opts.store ?? {}) } });
const errors = (body: string, opts: Parameters<typeof compileSnippet>[1] = {}) => compileSnippet(body, opts).diagnostics.filter((d) => d.severity === 'error').map((d) => d.code);
const warnings = (body: string) => compileSnippet(body).diagnostics.filter((d) => d.severity === 'warning').map((d) => d.code);

describe('assign', () => {
  it('sets a variable from any expression and filters', () => {
    expect(r('{% assign n = store.items.size %}{{ n }}')).toBe('4');
    expect(r("{% assign t = store.title | upcase | append: '!' %}{{ t }}")).toBe('LINEN SHIRT!');
    expect(r('{% assign sale = store.price | times: 0.8 | divided_by: 100 %}{{ sale }}')).toBe('360');
  });
  it('can be reassigned and read in conditions', () => {
    expect(r('{% assign x = 1 %}{% assign x = x | plus: 1 %}{% if x == 2 %}two{% endif %}')).toBe('two');
  });
  it('is visible after an if body and keeps values accumulated across loop passes', () => {
    expect(r('{% if store.items %}{% assign seen = 1 %}{% endif %}{{ seen }}')).toBe('1');
    expect(r('{% assign total = 0 %}{% for n in store.items %}{% assign total = total | plus: n %}{% endfor %}{{ total }}')).toBe('10');
  });
  it('does not leak the loop variable or forloop out of a loop', () => {
    expect(r('{% for n in store.items %}{% assign last_n = n %}{% endfor %}[{{ n }}][{{ last_n }}]')).toBe('[][4]');
  });
  it('rejects a malformed assign (SN1113)', () => {
    expect(errors('{% assign %}')).toContain('SN1113');
    expect(errors('{% assign x %}')).toContain('SN1113');
    expect(errors('{% assign x == 1 %}')).toContain('SN1113');
    expect(errors('{% assign 1x = 2 %}')).toContain('SN1113');
  });
  it('rejects names the page provides (SN2023)', () => {
    for (const name of ['section', 'block', 'product', 'settings', 'store']) {
      expect(errors(`{% assign ${name} = 1 %}`), name).toContain('SN2023');
      expect(errors(`{% capture ${name} %}x{% endcapture %}`), name).toContain('SN2023');
    }
  });
  it('warns when a variable is read before it is assigned (SN2024)', () => {
    expect(warnings('{{ later }}{% assign later = 1 %}')).toContain('SN2024');
    expect(warnings('{% assign later = 1 %}{{ later }}')).not.toContain('SN2024');
    expect(warnings('{% for later in store.items %}{{ later }}{% endfor %}{% assign later = 1 %}')).not.toContain('SN2024');
  });
  it('lets filters see assigned values in both languages', () => {
    const ar = renderSnippet("{% assign p = store.price %}{{ p | money }}", 'ar', { store });
    const en = renderSnippet("{% assign p = store.price %}{{ p | money }}", 'en', { store });
    expect(ar.render).toEqual([]);
    expect(en.html).toContain('450');
    expect(ar.dir).toBe('rtl');
  });
});

describe('capture', () => {
  it('stores rendered output as text', () => {
    expect(r("{% capture label %}{{ store.title }} ({{ store.items.size }}){% endcapture %}{{ label }}")).toBe('Linen shirt (4)');
  });
  it('can be filtered and used in conditions', () => {
    expect(r('{% capture s %}a-b{% endcapture %}{{ s | split: "-" | join: "+" }}')).toBe('a+b');
    expect(r('{% capture s %}yes{% endcapture %}{% if s == "yes" %}Y{% endif %}')).toBe('Y');
  });
  it('prints nothing where it is defined', () => {
    expect(r('[{% capture s %}hidden{% endcapture %}]')).toBe('[]');
  });
  it('captures loops and conditions', () => {
    expect(r('{% capture list %}{% for n in store.items %}{{ n }}{% unless forloop.last %},{% endunless %}{% endfor %}{% endcapture %}{{ list }}')).toBe('1,2,3,4');
  });
  it('escapes captured text when it is printed (nothing becomes markup)', () => {
    expect(r('{% capture s %}{{ store.evil }}{% endcapture %}{{ s }}', { store: { evil: '<img src=x onerror=alert(1)>' } })).not.toContain('<img');
  });
  it('is closed by endcapture only (SN1101, SN1102, SN1113)', () => {
    expect(errors('{% capture a %}x')).toContain('SN1101');
    expect(errors('{% capture a %}x{% endif %}')).toContain('SN1102');
    expect(errors('{% endcapture %}')).toContain('SN1102');
    expect(errors('{% capture %}x{% endcapture %}')).toContain('SN1113');
    expect(errors('{% capture a b %}x{% endcapture %}')).toContain('SN1113');
  });
  it('counts against the output budget', () => {
    const big = '{% for n in store.items %}' + 'x'.repeat(9000) + '{% endfor %}';
    const out = renderSnippet(`{% capture s %}${big}{% endcapture %}{{ s | size }}`, 'en', { store });
    expect(Number(out.html)).toBeLessThanOrEqual(10240);
  });
});

describe('scope', () => {
  const snippet = { 'snippets/show.sneferu': '[{{ x }}|{{ y }}]' };
  it('a snippet does not see the caller assigns unless they are passed', () => {
    expect(r("{% assign x = 1 %}{% render 'show' %}", { files: snippet })).toBe('[|]');
    expect(r("{% assign x = 1 %}{% render 'show', x: x %}", { files: snippet })).toBe('[1|]');
  });
  it('assigns made inside a snippet stay inside it', () => {
    expect(r("{% render 'set' %}[{{ inner }}]", { files: { 'snippets/set.sneferu': '{% assign inner = 5 %}{{ inner }}' } })).toBe('5[]');
  });
  it('capture follows the same rules', () => {
    expect(r("{% capture x %}cap{% endcapture %}{% render 'show' %}", { files: snippet })).toBe('[|]');
  });
  it('a theme with an assign in a snippet compiles clean', () => {
    expect(errors("{% render 'set' %}", { files: { 'snippets/set.sneferu': '{% assign inner = 5 %}{{ inner }}' } })).toEqual([]);
  });
});

describe('sections', () => {
  const files = {
    'sections/a.sneferu': "{% assign shared = 'from-a' %}<i>a:{{ shared }}</i><hk-schema>{\"name\":\"A\",\"settings\":{}}</hk-schema>",
    'sections/b.sneferu': '<i>b:[{{ shared }}]</i><hk-schema>{"name":"B","settings":{}}</hk-schema>',
  };
  const sections = [{ id: 'one', type: 'a' }, { id: 'two', type: 'b' }];
  it('an assign in one section is not visible in the next, nor in the template', () => {
    const out = renderSnippet('<hk-sections />[t:{{ shared }}]', 'en', { files, sections });
    expect(out.compile.filter((d) => d.severity === 'error')).toEqual([]);
    expect(out.html).toContain('a:from-a');
    expect(out.html).toContain('b:[]');
    expect(out.html).toContain('[t:]');
  });
  it('the same section twice starts fresh each time', () => {
    const twice = [{ id: 'one', type: 'a' }, { id: 'three', type: 'a' }];
    const out = renderSnippet('<hk-sections />', 'ar', { files, sections: twice });
    expect(out.html.match(/a:from-a/g)).toHaveLength(2);
  });
});

describe('caps', () => {
  it('limits how many variables one scope holds (SN4015) and stays total', () => {
    const many = Array.from({ length: 105 }, (_, i) => `{% assign v${i} = ${i} %}`).join('');
    const out = renderSnippet(`${many}{{ v0 }}-{{ v99 }}-{{ v104 }}`, 'en', { store });
    expect(out.html).toBe('0-99-');
    expect(out.render.map((d) => d.code)).toContain('SN4015');
  });
  it('limits a long assigned string', () => {
    const out = renderSnippet("{% assign s = store.title | append: store.title %}{{ s | size }}", 'en', { store: { title: 'x'.repeat(8000) } });
    expect(Number(out.html)).toBeLessThanOrEqual(10240);
  });
});
