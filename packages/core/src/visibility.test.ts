import { describe, it, expect } from 'vitest';
import { evaluateVisibleIf, validateVisibleIf, VISIBLE_IF_LIMITS } from './visibility';
import { tokenPaths } from './design-tokens';

const cx = { settings: new Set(['layout', 'show_title', 'columns', 'mobile_columns', 'tags']), tokenPaths: new Set(tokenPaths({ colors: { accent: '#B45309' } })), file: 'sections/grid.sneferu', at: "setting 'x'" };
const check = (v: unknown) => validateVisibleIf(v, cx);
const msgs = (v: unknown) => check(v).map((d) => `${d.code} ${d.message}`);

describe('validateVisibleIf', () => {
  it('accepts the old form and every new form', () => {
    for (const ok of [
      { setting: 'layout', equals: 'grid' },
      { setting: 'layout', not_equals: 'list' },
      { setting: 'layout', in: ['grid', 'masonry'] },
      { setting: 'layout', not_in: ['list'] },
      { setting: 'show_title' },
      { setting: 'columns', not_equals: { setting: 'mobile_columns' } },
      { token: 'buttons.primary.case', equals: 'uppercase' },
      { setting: 'layout', equals: { token: 'colors.accent' } },
      { and: [{ setting: 'show_title' }, { or: [{ setting: 'layout', equals: 'grid' }, { not: { setting: 'columns', equals: 2 } }] }] },
    ]) expect(check(ok), JSON.stringify(ok)).toEqual([]);
  });

  it('names the file and the setting, with a code', () => {
    const [d] = check({ setting: 'nope', equals: 1 });
    expect(d).toMatchObject({ code: 'SN3070', severity: 'error', file: 'sections/grid.sneferu' });
    expect(d!.message).toBe("setting 'x': visible_if refers to setting 'nope', which does not exist");
  });

  it('reports a missing setting inside and / or / not and in an operand', () => {
    expect(msgs({ and: [{ setting: 'show_title' }, { setting: 'gone' }] })).toEqual(["SN3070 setting 'x': visible_if refers to setting 'gone', which does not exist"]);
    expect(msgs({ not: { setting: 'gone2', equals: 1 } })[0]).toContain("'gone2'");
    expect(msgs({ setting: 'layout', equals: { setting: 'gone3' } })[0]).toContain('"equals" refers to setting \'gone3\'');
    expect(msgs({ token: 'spacing.99', equals: '1px' })[0]).toContain("token 'spacing.99', which is not a token");
  });

  it('rejects wrong shapes', () => {
    expect(msgs('grid')[0]).toContain('SN3069');
    expect(msgs([])[0]).toContain('must be an object');
    expect(msgs({})[0]).toContain('needs exactly one of "setting" and "token"');
    expect(msgs({ setting: 'layout', token: 'colors.accent' })[0]).toContain('exactly one');
    expect(msgs({ setting: 'layout', equals: 1, not_equals: 2 })[0]).toContain('more than one of equals, not_equals');
    expect(msgs({ setting: 'layout', eq: 1 })[0]).toContain('unknown key "eq"');
    expect(msgs({ setting: 'layout', in: 'grid' })[0]).toContain('"in" must be a list');
    expect(msgs({ setting: 'layout', in: [] })[0]).toContain('"in" must be a list');
    expect(msgs({ setting: 'layout', equals: { foo: 1 } })[0]).toContain('"equals" must be a string, number, boolean, null');
    expect(msgs({ and: [] })[0]).toContain('"and" must be a list');
    expect(msgs({ and: [{ setting: 'layout' }], or: [] })[0]).toContain('"and" cannot be combined');
  });

  it('limits nesting and size', () => {
    let deep: unknown = { setting: 'layout' };
    for (let i = 0; i < VISIBLE_IF_LIMITS.depth + 1; i += 1) deep = { not: deep };
    expect(msgs(deep)[0]).toContain(`nests more than ${VISIBLE_IF_LIMITS.depth} levels`);
    const many = { or: Array.from({ length: VISIBLE_IF_LIMITS.leaves + 1 }, () => ({ setting: 'layout' })) };
    expect(msgs({ and: [many, { or: many.or }].slice(0, 1) }).join('\n')).toContain(`more than ${VISIBLE_IF_LIMITS.leaves} conditions`);
  });
});

describe('evaluateVisibleIf', () => {
  const env = (settings: Record<string, unknown>) => ({ settings, tokens: { colors: { accent: '#B45309' }, buttons: { primary: { case: 'uppercase' } } } });

  it('equals and not_equals, comparing a number and its text as equal', () => {
    expect(evaluateVisibleIf({ setting: 'layout', equals: 'grid' }, env({ layout: 'grid' }))).toBe(true);
    expect(evaluateVisibleIf({ setting: 'layout', equals: 'grid' }, env({ layout: 'list' }))).toBe(false);
    expect(evaluateVisibleIf({ setting: 'columns', equals: 3 }, env({ columns: '3' }))).toBe(true);
    expect(evaluateVisibleIf({ setting: 'layout', not_equals: 'grid' }, env({ layout: 'list' }))).toBe(true);
    expect(evaluateVisibleIf({ setting: 'show_title', equals: true }, env({ show_title: true }))).toBe(true);
    expect(evaluateVisibleIf({ setting: 'show_title', equals: true }, env({}))).toBe(false);
  });

  it('in and not_in', () => {
    const c = { setting: 'layout', in: ['grid', 'masonry'] };
    expect(evaluateVisibleIf(c, env({ layout: 'masonry' }))).toBe(true);
    expect(evaluateVisibleIf(c, env({ layout: 'list' }))).toBe(false);
    expect(evaluateVisibleIf({ setting: 'layout', not_in: ['list'] }, env({ layout: 'grid' }))).toBe(true);
    expect(evaluateVisibleIf({ setting: 'layout', not_in: ['list'] }, env({ layout: 'list' }))).toBe(false);
  });

  it('a bare setting is a truthiness test', () => {
    expect(evaluateVisibleIf({ setting: 'show_title' }, env({ show_title: true }))).toBe(true);
    expect(evaluateVisibleIf({ setting: 'show_title' }, env({ show_title: false }))).toBe(false);
    expect(evaluateVisibleIf({ setting: 'tags' }, env({ tags: [] }))).toBe(false);
    expect(evaluateVisibleIf({ setting: 'tags' }, env({ tags: ['a'] }))).toBe(true);
    expect(evaluateVisibleIf({ setting: 'layout' }, env({ layout: '' }))).toBe(false);
  });

  it('and, or, not', () => {
    const c = { and: [{ setting: 'show_title' }, { or: [{ setting: 'layout', equals: 'grid' }, { not: { setting: 'columns', equals: 2 } }] }] };
    expect(evaluateVisibleIf(c, env({ show_title: true, layout: 'grid', columns: 2 }))).toBe(true);
    expect(evaluateVisibleIf(c, env({ show_title: true, layout: 'list', columns: 2 }))).toBe(false);
    expect(evaluateVisibleIf(c, env({ show_title: true, layout: 'list', columns: 4 }))).toBe(true);
    expect(evaluateVisibleIf(c, env({ show_title: false, layout: 'grid' }))).toBe(false);
  });

  it('compares with another setting and with a token', () => {
    expect(evaluateVisibleIf({ setting: 'columns', not_equals: { setting: 'mobile_columns' } }, env({ columns: 3, mobile_columns: 2 }))).toBe(true);
    expect(evaluateVisibleIf({ setting: 'columns', not_equals: { setting: 'mobile_columns' } }, env({ columns: 2, mobile_columns: 2 }))).toBe(false);
    expect(evaluateVisibleIf({ token: 'buttons.primary.case', equals: 'uppercase' }, env({}))).toBe(true);
    expect(evaluateVisibleIf({ token: 'buttons.primary.case', equals: 'uppercase' }, env({ token_btn_primary_case: 'none' }))).toBe(false);
    expect(evaluateVisibleIf({ setting: 'color', equals: { token: 'colors.accent' } }, env({ color: '#B45309' }))).toBe(true);
    expect(evaluateVisibleIf({ token: 'spacing.4', equals: '24px' }, env({}))).toBe(true);
    expect(evaluateVisibleIf({ token: 'spacing.4', equals: '24px' }, env({ token_space_4: 32 }))).toBe(false);
  });

  it('shows the setting when there is no condition or it cannot be read', () => {
    expect(evaluateVisibleIf(undefined, env({}))).toBe(true);
    expect(evaluateVisibleIf('x', env({}))).toBe(true);
    expect(evaluateVisibleIf({ foo: 1 }, env({}))).toBe(true);
  });
});
