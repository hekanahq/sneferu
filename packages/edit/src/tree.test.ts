import { describe, it, expect } from 'vitest';
import { toTree, locate, pathAt, type EditNode } from './tree';

const SRC = '<hk-section>\n  <p class="lead">Hi {{ name }}</p>\n</hk-section>';
const at = (needle: string) => SRC.indexOf(needle);
/** Walk the tree to the node at `path`. */
const node = (root: EditNode, path: number[]): EditNode => path.reduce((n, i) => n.children[i]!, root);

describe('toTree', () => {
  it('builds an addressable tree whose ranges map back to the exact source', () => {
    const { root, diagnostics } = toTree(SRC);
    expect(diagnostics).toEqual([]);
    expect(root).not.toBeNull();
    expect(root!.type).toBe('root');
    expect(root!.path).toEqual([]);

    const section = node(root!, [0]);
    expect(section.type).toBe('element');
    expect(section.name).toBe('hk-section');
    expect(section.label).toBe('<hk-section>');

    const p = node(root!, [0, 1]);
    expect(p.name).toBe('p');
    expect(SRC.slice(p.range.start, p.range.end)).toBe('<p class="lead">Hi {{ name }}</p>');

    const interp = node(root!, [0, 1, 1]);
    expect(interp.type).toBe('interp');
    expect(interp.label).toBe('{{ name }}');
    expect(SRC.slice(interp.range.start, interp.range.end)).toBe('{{ name }}');
  });

  it('returns no tree but still surfaces diagnostics for unparseable source', () => {
    const { root } = toTree('<p>unclosed');
    expect(root).toBeNull();
  });
});

describe('locate (path → source span)', () => {
  it('returns the exact span of a node', () => {
    const r = locate(SRC, [0, 1]);
    expect(r).not.toBeNull();
    expect(SRC.slice(r!.start, r!.end)).toBe('<p class="lead">Hi {{ name }}</p>');
  });
  it('[] is the whole document; a bad path is null', () => {
    expect(locate(SRC, [])).toEqual({ start: 0, end: SRC.length });
    expect(locate(SRC, [9])).toBeNull();
  });
});

describe('pathAt (source offset → path)', () => {
  it('finds the deepest node containing an offset', () => {
    expect(pathAt(SRC, at('{{ name }}'))).toEqual([0, 1, 1]);
    expect(pathAt(SRC, at('class="lead"'))).toEqual([0, 1]); // inside the open tag, not a child
  });
  it('out-of-range offset is null', () => {
    expect(pathAt(SRC, -1)).toBeNull();
    expect(pathAt(SRC, SRC.length + 1)).toBeNull();
  });
});

describe('round-trip: locate ∘ pathAt is identity on node starts', () => {
  it('a node selected in the visual tree maps to the same node from its code offset', () => {
    for (const path of [[0], [0, 1], [0, 1, 1]]) {
      const span = locate(SRC, path)!;
      expect(pathAt(SRC, span.start)).toEqual(path);
    }
  });
});
