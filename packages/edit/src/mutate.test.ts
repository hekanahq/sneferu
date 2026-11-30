import { describe, it, expect } from 'vitest';
import { parse } from '@hekana/prettier-plugin-sneferu';
import { mutate } from './mutate';

/** A mutation must never leave the file unparseable. */
const parses = (s: string) => {
  expect(() => parse(s)).not.toThrow();
};

describe('set-text', () => {
  it('replaces a text node and nothing else', () => {
    const r = mutate('<p>Hello</p>', [{ op: 'set-text', path: [0, 0], value: 'Hi' }]);
    expect(r.source).toBe('<p>Hi</p>');
    expect(r.applied).toBe(1);
    expect(r.errors).toEqual([]);
    parses(r.source);
  });

  it('HTML-escapes the new text so it stays literal', () => {
    const r = mutate('<p>x</p>', [{ op: 'set-text', path: [0, 0], value: 'a < b & c' }]);
    expect(r.source).toBe('<p>a &lt; b &amp; c</p>');
    parses(r.source);
  });

  it('refuses a non-text target without touching the source', () => {
    const r = mutate('<p>x</p>', [{ op: 'set-text', path: [0], value: 'y' }]);
    expect(r.source).toBe('<p>x</p>');
    expect(r.applied).toBe(0);
    expect(r.errors[0]?.code).toBe('SNE_TARGET');
  });
});

describe('set-attr', () => {
  it('adds an attribute', () => {
    const r = mutate('<p>Hi</p>', [{ op: 'set-attr', path: [0], name: 'class', value: 'lead' }]);
    expect(r.source).toBe('<p class="lead">Hi</p>');
    parses(r.source);
  });
  it('updates an existing attribute, keeping its quote style', () => {
    const r = mutate("<p class='a'>Hi</p>", [{ op: 'set-attr', path: [0], name: 'class', value: 'b' }]);
    expect(r.source).toBe("<p class='b'>Hi</p>");
  });
  it('removes an attribute', () => {
    const r = mutate('<p class="a" id="x">Hi</p>', [{ op: 'set-attr', path: [0], name: 'class', value: undefined }]);
    expect(r.source).toBe('<p id="x">Hi</p>');
  });
  it('preserves self-closing form', () => {
    const r = mutate('<hk-image src="a.webp" />', [{ op: 'set-attr', path: [0], name: 'alt', value: 'hero' }]);
    expect(r.source).toBe('<hk-image src="a.webp" alt="hero" />');
    parses(r.source);
  });
});

describe('set-schema', () => {
  it('sets a nested key in the <hk-schema> JSON', () => {
    const src = '<hk-section></hk-section>\n<hk-schema>\n{ "name": { "en": "Hero" }, "settings": {} }\n</hk-schema>';
    const r = mutate(src, [{ op: 'set-schema', path: [2], keyPath: ['name', 'en'], value: 'Banner' }]);
    expect(r.applied).toBe(1);
    expect(r.source).toContain('"Banner"');
    parses(r.source);
    const schema = parse(r.source).children.find((n) => n.type === 'schema');
    expect(schema && schema.type === 'schema' && JSON.parse(schema.json).name.en).toBe('Banner');
  });
});

describe('remove-node', () => {
  it('deletes a node and the blank line it sat on', () => {
    const src = '<ul>\n  <li>a</li>\n  <li>b</li>\n</ul>';
    const r = mutate(src, [{ op: 'remove-node', path: [0, 1] }]);
    expect(r.source).toBe('<ul>\n  <li>b</li>\n</ul>');
    parses(r.source);
  });
});

describe('insert-node', () => {
  it('inserts raw source as a child at an index', () => {
    const src = '<ul>\n  <li>a</li>\n</ul>';
    const r = mutate(src, [{ op: 'insert-node', parent: [0], index: 2, source: '  <li>b</li>\n' }]);
    expect(r.applied).toBe(1);
    expect(r.source).toContain('<li>a</li>');
    expect(r.source).toContain('<li>b</li>');
    parses(r.source);
  });
});

describe('source preservation', () => {
  it('leaves comments, loops, interpolations and conditionals byte-intact', () => {
    const src = [
      '<hk-section>',
      '  <!-- keep this comment -->',
      '  {% for x in section.settings.items limit: 3 %}{{ x.title }}{% endfor %}',
      '  {% if section.settings.show %}<p>shown</p>{% endif %}',
      '  <p>edit me</p>',
      '</hk-section>',
    ].join('\n');
    // children of hk-section: text, comment, text, for, text, if, text, p, text
    const r = mutate(src, [{ op: 'set-text', path: [0, 7, 0], value: 'edited' }]);
    expect(r.applied).toBe(1);
    expect(r.source).toContain('<!-- keep this comment -->');
    expect(r.source).toContain('{% for x in section.settings.items limit: 3 %}{{ x.title }}{% endfor %}');
    expect(r.source).toContain('{% if section.settings.show %}<p>shown</p>{% endif %}');
    expect(r.source).toContain('<p>edited</p>');
    parses(r.source);
  });
});

describe('safety', () => {
  it('skips a bad path, applies the rest, and reports it', () => {
    const r = mutate('<p>x</p>', [
      { op: 'set-text', path: [9], value: 'nope' },
      { op: 'set-attr', path: [0], name: 'id', value: 'ok' },
    ]);
    expect(r.applied).toBe(1);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]?.code).toBe('SNE_PATH');
    expect(r.source).toBe('<p id="ok">x</p>');
  });

  it('never accepts an edit that would break parsing', () => {
    const r = mutate('<p>x</p>', [{ op: 'insert-node', parent: [], index: 0, source: '<div>' }]);
    expect(r.applied).toBe(0);
    expect(r.errors[0]?.code).toBe('SNE_WOULD_BREAK');
    expect(r.source).toBe('<p>x</p>');
  });

  it('returns a diagnostic and the untouched source for unparseable input', () => {
    const r = mutate('<p>unclosed', []);
    expect(r.applied).toBe(0);
    expect(r.errors[0]?.code).toBe('SNE_PARSE');
    expect(r.source).toBe('<p>unclosed');
  });
});
