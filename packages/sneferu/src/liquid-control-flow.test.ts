import { describe, it, expect } from 'vitest';
import { compileSnippet, renderBoth, renderSnippet } from './liquid-fixture';

const store = { items: [1, 2, 3, 4, 5], names: ['a', 'b', 'c'], empty: [], color: 'red', tags: ['new', 'sale'], note: 'free shipping today' };
const r = (body: string, extra: Record<string, unknown> = {}) => renderBoth(body, { store: { ...store, ...extra } });
const codes = (body: string) => compileSnippet(body).diagnostics.filter((d) => d.severity === 'error').map((d) => d.code);

describe('unless', () => {
  it('renders its body when the condition is false, else otherwise', () => {
    expect(r('{% unless store.empty %}none{% endunless %}')).toBe('none');
    expect(r('{% unless store.items %}A{% else %}B{% endunless %}')).toBe('B');
  });
  it('accepts elsif and compound conditions', () => {
    expect(r("{% unless store.color == 'red' and store.items %}x{% elsif store.color == 'red' %}red{% else %}other{% endunless %}")).toBe('red');
  });
  it('is closed by endunless only', () => {
    expect(codes('{% unless store.x %}a{% endif %}')).toContain('SN1102');
    expect(codes('{% unless store.x %}a')).toContain('SN1101');
  });
});

describe('case / when', () => {
  const tpl = "{% case store.color %}{% when 'red' %}R{% when 'green', 'blue' %}GB{% else %}?{% endcase %}";
  it('picks the matching branch', () => {
    expect(r(tpl)).toBe('R');
    expect(r(tpl, { color: 'blue' })).toBe('GB');
    expect(r(tpl, { color: 'pink' })).toBe('?');
  });
  it('accepts "or" between values and numbers', () => {
    expect(r("{% case store.n %}{% when 1 or 2 %}low{% when 3 %}three{% endcase %}", { n: 2 })).toBe('low');
    expect(r("{% case store.n %}{% when 1 or 2 %}low{% when 3 %}three{% endcase %}", { n: 3 })).toBe('three');
  });
  it('renders nothing when nothing matches and there is no else', () => {
    expect(r("{% case store.color %}{% when 'x' %}X{% endcase %}")).toBe('');
  });
  it('nests inside a for loop', () => {
    expect(r("{% for n in store.items %}{% case n %}{% when 1 %}one{% when 2, 3 %}few{% else %}many{% endcase %},{% endfor %}")).toBe('one,few,few,many,many,');
  });
  it('rejects content before the first when, when outside case and elsif inside case', () => {
    expect(codes("{% case store.color %}oops{% when 'red' %}R{% endcase %}")).toContain('SN1111');
    expect(codes("{% when 'x' %}")).toContain('SN1102');
    expect(codes("{% case store.color %}{% elsif store.x %}{% endcase %}")).toContain('SN1102');
    expect(codes("{% case store.color %}{% else %}x{% when 'a' %}{% endcase %}")).toContain('SN1109');
  });
  it('an empty case with only an else shows the else', () => {
    expect(r('{% case store.color %}{% else %}fallback{% endcase %}')).toBe('fallback');
  });
});

describe('contains', () => {
  it('tests a substring of a string', () => {
    expect(r("{% if store.note contains 'shipping' %}yes{% else %}no{% endif %}")).toBe('yes');
    expect(r("{% if store.note contains 'refund' %}yes{% else %}no{% endif %}")).toBe('no');
  });
  it('tests membership of an array', () => {
    expect(r("{% if store.tags contains 'sale' %}yes{% else %}no{% endif %}")).toBe('yes');
    expect(r("{% if store.tags contains 'sal' %}yes{% else %}no{% endif %}")).toBe('no');
  });
  it('is false for anything else, never throws', () => {
    expect(r("{% if store.missing contains 'a' %}yes{% else %}no{% endif %}")).toBe('no');
    expect(r("{% if store.color contains store.missing %}yes{% else %}no{% endif %}")).toBe('no');
  });
  it('composes with not and and', () => {
    expect(r("{% if store.tags contains 'sale' and not store.note contains 'refund' %}ok{% endif %}")).toBe('ok');
  });
});

describe('for modifiers', () => {
  it('limit, offset and reversed', () => {
    expect(r('{% for n in store.items limit: 2 %}{{ n }}{% endfor %}')).toBe('12');
    expect(r('{% for n in store.items offset: 2 %}{{ n }}{% endfor %}')).toBe('345');
    expect(r('{% for n in store.items offset: 1 limit: 2 %}{{ n }}{% endfor %}')).toBe('23');
    expect(r('{% for n in store.items reversed %}{{ n }}{% endfor %}')).toBe('54321');
  });
  it('reverses after slicing, as Liquid does', () => {
    expect(r('{% for n in store.items limit: 2 reversed %}{{ n }}{% endfor %}')).toBe('21');
    expect(r('{% for n in store.items reversed limit: 2 offset: 1 %}{{ n }}{% endfor %}')).toBe('32');
  });
  it('an offset past the end renders the else', () => {
    expect(r('{% for n in store.items offset: 9 %}{{ n }}{% else %}none{% endfor %}')).toBe('none');
  });
  it('else runs for an empty or missing list only', () => {
    expect(r('{% for n in store.empty %}{{ n }}{% else %}empty{% endfor %}')).toBe('empty');
    expect(r('{% for n in store.missing %}{{ n }}{% else %}empty{% endfor %}')).toBe('empty');
    expect(r('{% for n in store.items %}{{ n }}{% else %}empty{% endfor %}')).toBe('12345');
  });
  it('rejects a repeated or unknown modifier and a duplicate else', () => {
    expect(codes('{% for n in store.items limit: 1 limit: 2 %}{% endfor %}')).toContain('SN1105');
    expect(codes('{% for n in store.items skip: 2 %}{% endfor %}')).toContain('SN1105');
    expect(codes('{% for n in store.items %}{% else %}{% else %}{% endfor %}')).toContain('SN1109');
    expect(codes('{% for n in store.items offset: 5000 %}{% endfor %}')).toContain('SN2022');
  });
});

describe('forloop', () => {
  it('has the whole Liquid object', () => {
    const t = '{% for n in store.names %}{{ forloop.index }}/{{ forloop.index0 }}/{{ forloop.rindex }}/{{ forloop.rindex0 }}/{{ forloop.length }}/{% if forloop.first %}F{% endif %}{% if forloop.last %}L{% endif %};{% endfor %}';
    expect(r(t)).toBe('1/0/3/2/3/F;2/1/2/1/3/;3/2/1/0/3/L;');
  });
  it('length and last follow offset and limit', () => {
    expect(r('{% for n in store.items offset: 1 limit: 3 %}{{ forloop.length }}{% if forloop.last %}L{% endif %}{% endfor %}')).toBe('333L');
  });
  it('parentloop reaches the enclosing loop', () => {
    expect(r('{% for a in store.names limit: 2 %}{% for b in store.names limit: 2 %}{{ forloop.parentloop.index }}{{ forloop.index }} {% endfor %}{% endfor %}')).toBe('11 12 21 22 ');
  });
});

describe('break and continue', () => {
  it('break stops the loop', () => {
    expect(r('{% for n in store.items %}{% if n == 3 %}{% break %}{% endif %}{{ n }}{% endfor %}')).toBe('12');
  });
  it('continue skips to the next pass', () => {
    expect(r('{% for n in store.items %}{% if n == 3 %}{% continue %}{% endif %}{{ n }}{% endfor %}')).toBe('1245');
  });
  it('they only affect the inner loop', () => {
    expect(r('{% for a in store.names %}{% for b in store.items %}{% if b == 2 %}{% break %}{% endif %}{{ b }}{% endfor %}|{% endfor %}')).toBe('1|1|1|');
  });
  it('work inside case and elements', () => {
    expect(r("{% for n in store.items %}<i>{% case n %}{% when 2 %}{% continue %}{% when 4 %}{% break %}{% endcase %}{{ n }}</i>{% endfor %}")).toBe('<i>1</i><i></i><i>3</i><i></i>');
  });
  it('are errors outside a loop (SN1112)', () => {
    expect(codes('{% break %}')).toContain('SN1112');
    expect(codes('{% for n in store.items %}{% else %}{% continue %}{% endfor %}')).toContain('SN1112');
  });
  it('count against the iteration budget like any pass', () => {
    const big = Array.from({ length: 250 }, (_, i) => i);
    const out = renderSnippet('{% for a in store.big %}{% for b in store.big %}{% continue %}{% endfor %}{% endfor %}', 'en', { store: { big } });
    expect(out.render.map((d) => d.code)).toEqual(['SN4001']);
  });
});

describe('comment, raw and whitespace control', () => {
  it('comment drops everything inside, even directives', () => {
    expect(r('a{% comment %}hidden {{ store.color }} {% if x %}{% endcomment %}b')).toBe('ab');
  });
  it('comments nest', () => {
    expect(r('a{% comment %}x{% comment %}y{% endcomment %}z{% endcomment %}b')).toBe('ab');
  });
  it('an inline # comment is dropped', () => {
    expect(r('a{% # a note %}b')).toBe('ab');
  });
  it('raw prints braces literally and keeps markup inert', () => {
    expect(r('{% raw %}{{ store.color }} {% if %} <b>{% endraw %}')).toBe('{{ store.color }} {% if %} &lt;b&gt;');
  });
  it('an unclosed comment or raw is SN1110', () => {
    expect(codes('{% comment %}x')).toContain('SN1110');
    expect(codes('{% raw %}x')).toContain('SN1110');
  });
  it('accepts {%- -%} and {{- -}} so pasted Liquid parses', () => {
    expect(r('{%- if store.color -%}{{- store.color -}}{%- endif -%}')).toBe('red');
    expect(r('{%- if store.color -%} {{- store.color -}} {%- endif -%}').trim()).toBe('red');
    expect(r('{%- for n in store.items limit: 2 -%}{{- n -}}{%- endfor -%}')).toBe('12');
  });
  it('keeps negative numbers: {{ -1 }}', () => {
    expect(r('{{ -1 }}')).toBe('-1');
  });
});

describe('errors', () => {
  it('the unknown directive message lists the new ones', () => {
    const d = compileSnippet('{% cycle a %}').diagnostics.find((x) => x.code === 'SN1106')!;
    for (const w of ['unless', 'case', 'when', 'break', 'continue']) expect(d.message).toContain(w);
  });
});
