import { parse, type Node, type Root } from '@hekana/prettier-plugin-sneferu';
import { parseTemplate } from '@hekana/sneferu-compiler';
import type { Diagnostic } from '@hekana/sneferu-core';
import { childrenOf, resolve, type NodePath } from './mutate';

/**
 * The reverse direction of {@link mutate}: read a `.snf` file as an addressable
 * tree with source ranges, and map between a node PATH and a source OFFSET.
 *
 * Together these make code↔visual round-trip work:
 *  - `toTree`  — render the visual hierarchy panel from source (spec §8).
 *  - `locate`  — a visual selection (path) → the source span to highlight.
 *  - `pathAt`  — a cursor in the code editor (offset) → the node to select.
 *
 * Paths are the same child-index chains `mutate` consumes, so a selection made in
 * either editor is directly applicable in the other.
 */

export interface SourceRange {
  start: number;
  end: number;
}

export interface EditNode {
  /** Child-index chain from the root. `[]` is the document root. */
  path: NodePath;
  type: Node['type'] | 'root';
  /** Exact source span of this node. */
  range: SourceRange;
  /** Short human label for the tree panel. */
  label: string;
  /** Tag name, for elements. */
  name?: string;
  children: EditNode[];
}

function clip(s: string, n = 24): string {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
}

function labelOf(n: Node | Root): string {
  switch (n.type) {
    case 'root':
      return 'document';
    case 'element':
      return `<${n.name}>`;
    case 'text': {
      const t = clip(n.value);
      return t ? `“${t}”` : 'text';
    }
    case 'comment':
      return '<!-- … -->';
    case 'interp':
      return `{{ ${clip(n.src, 20)} }}`;
    case 'directive':
      return `{% ${n.kw} %}`;
    case 'schema':
      return '<hk-schema>';
    case 'if':
      return '{% if %}';
    case 'for':
      return `{% ${clip(n.src, 20)} %}`;
    default:
      return (n as Node).type;
  }
}

function build(n: Node | Root, path: NodePath): EditNode {
  const node: EditNode = {
    path,
    type: n.type,
    range: { start: n.start, end: n.end },
    label: labelOf(n),
    children: childrenOf(n).map((c, i) => build(c, [...path, i])),
  };
  if (n.type === 'element') node.name = n.name;
  return node;
}

/** Parse source into an addressable tree with source ranges + compile diagnostics. */
export function toTree(source: string): { root: EditNode | null; diagnostics: Diagnostic[] } {
  let root: Root;
  try {
    root = parse(source);
  } catch {
    // Unparseable: no tree, but still surface what the compiler would report.
    return { root: null, diagnostics: parseTemplate(source, 'tree.snf').diagnostics };
  }
  return { root: build(root, []), diagnostics: parseTemplate(source, 'tree.snf').diagnostics };
}

/** The source span of the node at `path` (`[]` = the whole document), or null. */
export function locate(source: string, path: NodePath): SourceRange | null {
  let root: Root;
  try {
    root = parse(source);
  } catch {
    return null;
  }
  if (path.length === 0) return { start: root.start, end: root.end };
  const node = resolve(root, path);
  return node ? { start: node.start, end: node.end } : null;
}

/** The path of the deepest node containing `offset` (`[]` if only the root does). */
export function pathAt(source: string, offset: number): NodePath | null {
  if (offset < 0 || offset > source.length) return null;
  let root: Root;
  try {
    root = parse(source);
  } catch {
    return null;
  }
  const path: NodePath = [];
  let cur: Node | Root = root;
  for (;;) {
    const idx = childrenOf(cur).findIndex((k) => offset >= k.start && offset < k.end);
    if (idx === -1) break;
    path.push(idx);
    cur = childrenOf(cur)[idx]!;
  }
  return path;
}
