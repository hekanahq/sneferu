import { parse, type Node, type Root, type Attr } from '@hekana/prettier-plugin-sneferu';
import { parseTemplate } from '@hekana/sneferu-compiler';
import type { Diagnostic } from '@hekana/sneferu-core';

/**
 * Source-preserving mutation of a Sneferu `.snf` file.
 *
 * This is the primitive the visual editor (Hekana Studio) and the AI mutation
 * API both go through: a structured edit is turned into a surgical splice on the
 * original source, so comments, formatting, expressions, loops, conditionals and
 * every byte the merchant/developer did not touch survive unchanged. We never
 * regenerate the whole file — each op replaces only the exact span of its target.
 *
 * Nodes are addressed by a stable PATH: the chain of child indices from the root
 * (e.g. `[0, 2, 1]` = root's child 0 → its child 2 → its child 1). A path is as
 * stable as the surrounding structure — the same selection the visual tree shows.
 */

/** Child-index chain from the document root to a node. */
export type NodePath = number[];

export type MutationOp =
  /** Replace the literal text of a `text` node (HTML-escaped). */
  | { op: 'set-text'; path: NodePath; value: string }
  /**
   * Set, add or remove one attribute of an `element`.
   * `value: string` sets it; `value: null` makes it a boolean attribute;
   * `value: undefined` removes it.
   */
  | { op: 'set-attr'; path: NodePath; name: string; value: string | null | undefined }
  /** Delete a node (and the blank line it sat on, if it was alone on one). */
  | { op: 'remove-node'; path: NodePath }
  /** Insert raw source as a child of `parent` at `index` (into an element or the root). */
  | { op: 'insert-node'; parent: NodePath; index: number; source: string }
  /** Set a value at `keyPath` inside an `<hk-schema>` block's JSON. */
  | { op: 'set-schema'; path: NodePath; keyPath: (string | number)[]; value: unknown };

export interface MutateError {
  /** Index of the op in the input list. */
  op: number;
  code: string;
  message: string;
}

export interface MutateResult {
  /** The mutated source. Guaranteed to parse — a failed op is skipped, not forced. */
  source: string;
  /** How many ops were applied successfully. */
  applied: number;
  /** Ops that could not be applied (bad path, wrong node type, would break syntax). */
  errors: MutateError[];
  /** Compile diagnostics for the final source (same as the compiler would report). */
  diagnostics: Diagnostic[];
}

const SCHEMA_OPEN = '<hk-schema>';
const SCHEMA_CLOSE = '</hk-schema>';

export function childrenOf(n: Node | Root): Node[] {
  switch (n.type) {
    case 'root':
    case 'element':
      return (n as Root | Extract<Node, { type: 'element' }>).children;
    case 'for':
      return n.body;
    case 'if':
      // Flattened for addressing: every branch body then the else body.
      return [...n.branches.flatMap((b) => b.body), ...(n.else ? n.else.body : [])];
    default:
      return [];
  }
}

export function resolve(root: Root, path: NodePath): Node | null {
  let cur: Node | Root = root;
  for (const idx of path) {
    const kids = childrenOf(cur);
    const next = kids[idx];
    if (!next) return null;
    cur = next;
  }
  return cur === root ? null : (cur as Node);
}

function splice(src: string, start: number, end: number, replacement: string): string {
  return src.slice(0, start) + replacement + src.slice(end);
}

function escapeText(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

function buildOpenTag(name: string, attrs: Attr[], selfClosing: boolean): string {
  const body = attrs
    .map((a) => {
      if (a.value === null) return ` ${a.name}`;
      const q = a.quote || '"';
      return ` ${a.name}=${q}${a.value}${q}`;
    })
    .join('');
  return `<${name}${body}${selfClosing ? ' />' : '>'}`;
}

/** Offset in `src` to insert a new child of `parent` at `index`. */
function insertOffset(parent: Node | Root, index: number): number | null {
  const kids = childrenOf(parent);
  const anchorStart = parent.type === 'element' ? parent.openEnd : parent.type === 'root' ? 0 : null;
  if (anchorStart === null) return null; // for/if insertion is not supported yet
  if (kids.length === 0) return anchorStart;
  if (index <= 0) return kids[0]!.start;
  if (index >= kids.length) return kids[kids.length - 1]!.end;
  return kids[index]!.start;
}

function setAt(obj: Record<string, unknown>, keyPath: (string | number)[], value: unknown): void {
  let o: Record<string, unknown> = obj;
  for (let i = 0; i < keyPath.length - 1; i++) {
    const k = keyPath[i]!;
    const nxt = o[k];
    if (nxt == null || typeof nxt !== 'object') o[k] = {};
    o = o[k] as Record<string, unknown>;
  }
  o[keyPath[keyPath.length - 1]!] = value;
}

/** Apply one op to `src`, returning the new source or an error message. */
function applyOne(src: string, op: MutationOp): { source: string } | { error: string; code: string } {
  let root: Root;
  try {
    root = parse(src);
  } catch (e) {
    return { error: `source does not parse: ${(e as Error).message}`, code: 'SNE_PARSE' };
  }

  if (op.op === 'insert-node') {
    const parent = op.parent.length === 0 ? root : resolve(root, op.parent);
    if (!parent) return { error: `parent path [${op.parent}] not found`, code: 'SNE_PATH' };
    const off = insertOffset(parent, op.index);
    if (off === null) return { error: `cannot insert into a ${parent.type}`, code: 'SNE_TARGET' };
    return { source: splice(src, off, off, op.source) };
  }

  const node = resolve(root, op.path);
  if (!node) return { error: `path [${op.path}] not found`, code: 'SNE_PATH' };

  switch (op.op) {
    case 'set-text': {
      if (node.type !== 'text') return { error: `set-text needs a text node, got ${node.type}`, code: 'SNE_TARGET' };
      return { source: splice(src, node.start, node.end, escapeText(op.value)) };
    }
    case 'set-attr': {
      if (node.type !== 'element') return { error: `set-attr needs an element, got ${node.type}`, code: 'SNE_TARGET' };
      const attrs = node.attrs.map((a) => ({ ...a }));
      const existing = attrs.findIndex((a) => a.name === op.name);
      if (op.value === undefined) {
        if (existing === -1) return { source: src }; // nothing to remove — a no-op, not an error
        attrs.splice(existing, 1);
      } else if (existing === -1) {
        attrs.push({ name: op.name, value: op.value, quote: op.value === null ? '' : '"' });
      } else {
        attrs[existing] = { name: op.name, value: op.value, quote: op.value === null ? '' : attrs[existing]!.quote || '"' };
      }
      return { source: splice(src, node.start, node.openEnd, buildOpenTag(node.name, attrs, node.selfClosing)) };
    }
    case 'remove-node': {
      let start = node.start;
      let end = node.end;
      // If the node sits alone on its own line, take the leading indent + one newline with it.
      const lineStart = src.lastIndexOf('\n', start - 1) + 1;
      if (src.slice(lineStart, start).trim() === '') {
        start = lineStart;
        if (src[end] === '\n') end += 1;
      }
      return { source: splice(src, start, end, '') };
    }
    case 'set-schema': {
      if (node.type !== 'schema') return { error: `set-schema needs an <hk-schema> node, got ${node.type}`, code: 'SNE_TARGET' };
      let json: unknown;
      try {
        json = JSON.parse(node.json);
      } catch (e) {
        return { error: `<hk-schema> is not valid JSON: ${(e as Error).message}`, code: 'SNE_SCHEMA' };
      }
      if (json == null || typeof json !== 'object') return { error: '<hk-schema> root must be an object', code: 'SNE_SCHEMA' };
      setAt(json as Record<string, unknown>, op.keyPath, op.value);
      const innerStart = node.start + SCHEMA_OPEN.length;
      const innerEnd = node.end - SCHEMA_CLOSE.length;
      const body = `\n${JSON.stringify(json, null, 2)}\n`;
      return { source: splice(src, innerStart, innerEnd, body) };
    }
    default:
      return { error: `unknown op`, code: 'SNE_OP' };
  }
}

/**
 * Apply a sequence of structured ops to Sneferu source, preserving everything
 * each op does not touch. Ops are applied in order; an op that can't be applied
 * (bad path, wrong node type, or one that would make the file stop parsing) is
 * recorded and skipped — the returned source always parses.
 */
export function mutate(source: string, ops: MutationOp[]): MutateResult {
  // Reject unparseable input up front — we cannot address nodes we can't parse.
  try {
    parse(source);
  } catch (e) {
    return { source, applied: 0, errors: [{ op: -1, code: 'SNE_PARSE', message: (e as Error).message }], diagnostics: [] };
  }

  let cur = source;
  let applied = 0;
  const errors: MutateError[] = [];

  ops.forEach((op, i) => {
    const res = applyOne(cur, op);
    if ('error' in res) {
      errors.push({ op: i, code: res.code, message: res.error });
      return;
    }
    // Never accept an edit that breaks the syntax: parse the candidate first.
    try {
      parse(res.source);
    } catch (e) {
      errors.push({ op: i, code: 'SNE_WOULD_BREAK', message: `op would make the file invalid: ${(e as Error).message}` });
      return;
    }
    cur = res.source;
    applied += 1;
  });

  const { diagnostics } = parseTemplate(cur, 'edit.snf');
  return { source: cur, applied, errors, diagnostics };
}
