import { err, LIMITS, type Diagnostic, type Expr } from '@hekana/sneferu-core';
import { lex, type Loc, type RawAttr } from './lexer';
import { parseExpr, parseFor } from './expr';
import { VOID_ELEMENTS, type AstAttr, type AstNode } from './ast';
import { normalizeWhitespace } from './whitespace';

type Frame =
  | { kind: 'root'; body: AstNode[] }
  | { kind: 'el'; node: Extract<AstNode, { t: 'el' }>; body: AstNode[] }
  | { kind: 'if'; flavor: 'if' | 'unless' | 'case'; node: Extract<AstNode, { t: 'if' }>; body: AstNode[]; sawElse?: boolean; sawWhen?: boolean; subject?: Expr }
  | { kind: 'for'; node: Extract<AstNode, { t: 'for' }>; body: AstNode[]; sawElse?: boolean }
  | { kind: 'capture'; node: Extract<AstNode, { t: 'capture' }>; body: AstNode[] };

export const DIRECTIVES = 'if, elsif, else, endif, unless, endunless, case, when, endcase, for, endfor, break, continue, assign, capture, endcapture, render (and comment/raw blocks)';

/** The values of a `{% when a, 'b' or c %}` clause: split on commas and `or` outside quotes. */
export function splitWhen(s: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quote = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]!;
    if (quote) { cur += ch; if (ch === quote) quote = ''; continue; }
    if (ch === "'" || ch === '"') { quote = ch; cur += ch; continue; }
    if (ch === ',') { out.push(cur); cur = ''; continue; }
    const m = /^\s+or\s+/.exec(s.slice(i));
    if (m && cur.trim() !== '') { out.push(cur); cur = ''; i += m[0].length - 1; continue; }
    cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

/** Split on commas that are not inside quotes or parentheses. */
export function splitArgs(s: string): string[] {
  const out: string[] = [];
  let cur = ''; let quote = ''; let depth = 0;
  for (const ch of s) {
    if (quote) { cur += ch; if (ch === quote) quote = ''; continue; }
    if (ch === "'" || ch === '"') { quote = ch; cur += ch; continue; }
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

export function parseTemplate(src: string, file: string): { nodes: AstNode[]; schema?: unknown; diagnostics: Diagnostic[] } {
  const { tokens, diagnostics } = lex(src, file);
  const root: Frame = { kind: 'root', body: [] };
  const stack: Frame[] = [root];
  let schema: unknown;
  const top = () => stack[stack.length - 1]!;
  const push = (n: AstNode) => top().body.push(n);
  const at = (l: Loc) => ({ file, line: l.line, col: l.col });
  const expr = (s: string, l: Loc): Expr | undefined => {
    const r = parseExpr(s);
    if (!r.expr) diagnostics.push(err('SN1105', `invalid expression '${s}': ${r.error}`, at(l)));
    return r.expr;
  };
  const attrParts = (a: RawAttr): (string | Expr)[] => {
    if (a.value === null) return [];
    const parts: (string | Expr)[] = [];
    const re = /\{\{([\s\S]*?)\}\}/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(a.value))) {
      if (m.index > last) parts.push(a.value.slice(last, m.index));
      const e = expr(m[1]!.trim(), a.loc);
      if (e) parts.push(e);
      last = m.index + m[0].length;
    }
    if (last < a.value.length) parts.push(a.value.slice(last));
    return parts;
  };

  // nesting guard: past LIMITS.renderDepth we stop building the tree and only
  // track open/close balance until we are back at a legal depth
  let skip = 0;
  let deepReported = false;
  const tooDeep = (l: Loc): boolean => {
    if (stack.length - 1 < LIMITS.renderDepth) return false;
    if (!deepReported) { deepReported = true; diagnostics.push(err('SN1108', `nesting deeper than ${LIMITS.renderDepth} levels`, at(l))); }
    return true;
  };

  for (const tok of tokens) {
    if (skip > 0) {
      if (tok.t === 'open' && !tok.selfClosing && !VOID_ELEMENTS.has(tok.name)) skip++;
      else if (tok.t === 'close' && !VOID_ELEMENTS.has(tok.name)) skip--;
      else if (tok.t === 'dir') {
        const kw = tok.src.split(/\s+/)[0];
        if (kw === 'if' || kw === 'for') skip++;
        else if (kw === 'endif' || kw === 'endfor') skip--;
      } else if (tok.t === 'schema') {
        try { schema = JSON.parse(tok.json); } catch { diagnostics.push(err('SN1107', '<hk-schema> is not valid JSON', at(tok.loc))); }
      }
      continue;
    }
    switch (tok.t) {
      case 'text': push({ t: 'text', v: tok.v, loc: tok.loc }); break;
      case 'interp': { const e = expr(tok.src, tok.loc); if (e) push({ t: 'interp', expr: e, loc: tok.loc }); break; }
      case 'schema':
        try { schema = JSON.parse(tok.json); } catch { diagnostics.push(err('SN1107', '<hk-schema> is not valid JSON', at(tok.loc))); }
        break;
      case 'open': {
        if (tooDeep(tok.loc)) { if (!tok.selfClosing && !VOID_ELEMENTS.has(tok.name)) skip = 1; break; }
        const attrs: AstAttr[] = tok.attrs.map((a) => ({ name: a.name, parts: attrParts(a), loc: a.loc }));
        const node: Extract<AstNode, { t: 'el' }> = { t: 'el', tag: tok.name, attrs, children: [], selfClosing: tok.selfClosing, loc: tok.loc };
        push(node);
        if (!tok.selfClosing && !VOID_ELEMENTS.has(tok.name)) stack.push({ kind: 'el', node, body: node.children });
        break;
      }
      case 'close': {
        if (VOID_ELEMENTS.has(tok.name)) break;
        let idx = -1;
        for (let k = stack.length - 1; k > 0; k--) {
          const fr = stack[k]!;
          if (fr.kind === 'el' && fr.node.tag === tok.name) { idx = stack.length - 1 - k; break; }
        }
        if (idx === -1) { diagnostics.push(err('SN1104', `</${tok.name}> has no matching opening tag`, at(tok.loc))); break; }
        const f = top();
        if (f.kind !== 'el' || f.node.tag !== tok.name) {
          const open = f.kind === 'el' ? `<${f.node.tag}>` : `{% ${f.kind} %}`;
          const ol = (f as { node: { loc: Loc } }).node.loc;
          diagnostics.push(err('SN1103', `</${tok.name}> closes ${open} opened at ${ol.line}:${ol.col}`, at(tok.loc)));
        }
        stack.length = stack.length - 1 - idx;
        break;
      }
      case 'dir': {
          const kw = tok.src.split(/\s+/)[0] ?? '';
          const arg = tok.src.slice(kw.length).trim();
          if ((kw === 'if' || kw === 'unless' || kw === 'case' || kw === 'for') && tooDeep(tok.loc)) { skip = 1; break; }
          const falseTest = (): Expr => ({ k: 'lit', v: false });
          if (kw === 'if' || kw === 'unless') {
            const e = expr(arg, tok.loc);
            const test: Expr = e ? (kw === 'unless' ? { k: 'not', a: e } : e) : falseTest();
            const node: Extract<AstNode, { t: 'if' }> = { t: 'if', branches: [{ test, body: [] }], loc: tok.loc };
            push(node);
            stack.push({ kind: 'if', flavor: kw, node, body: node.branches[0]!.body });
          } else if (kw === 'case') {
            const subject = expr(arg, tok.loc);
            const node: Extract<AstNode, { t: 'if' }> = { t: 'if', branches: [], loc: tok.loc };
            push(node);
            stack.push({ kind: 'if', flavor: 'case', node, body: [], ...(subject ? { subject } : {}) });
          } else if (kw === 'when') {
            const f = top();
            if (f.kind !== 'if' || f.flavor !== 'case') { diagnostics.push(err('SN1102', '{% when %} outside {% case %}', at(tok.loc))); break; }
            if (f.sawElse) { diagnostics.push(err('SN1109', '{% when %} after {% else %}', at(tok.loc))); break; }
            if (!f.sawWhen) {
              f.sawWhen = true;
              if (f.body.some((x) => x.t !== 'text' || x.v.trim() !== '')) diagnostics.push(err('SN1111', 'content between {% case %} and the first {% when %} is never shown', at(f.node.loc)));
            }
            const values = splitWhen(arg);
            if (values.length === 0) { diagnostics.push(err('SN1105', "expected {% when value %} or {% when 'a', 'b' %}", at(tok.loc))); }
            const tests = values.map((v) => expr(v, tok.loc)).filter((x): x is Expr => !!x).map((v): Expr => ({ k: 'cmp', op: '==', a: f.subject ?? { k: 'lit', v: null }, b: v }));
            const test = tests.length === 0 ? falseTest() : tests.reduce((a, b): Expr => ({ k: 'or', a, b }));
            const b = { test, body: [] as AstNode[] };
            f.node.branches.push(b);
            f.body = b.body;
          } else if (kw === 'elsif' || kw === 'else') {
            const f = top();
            if (f.kind === 'for' && kw === 'else') {
              if (f.sawElse) { diagnostics.push(err('SN1109', 'duplicate {% else %}', at(tok.loc))); break; }
              f.node.else = [];
              f.body = f.node.else;
              f.sawElse = true;
              break;
            }
            if (f.kind !== 'if') { diagnostics.push(err('SN1102', `{% ${kw} %} outside {% if %}${kw === 'else' ? ', {% unless %}, {% case %} or {% for %}' : ''}`, at(tok.loc))); break; }
            if (kw === 'elsif' && f.flavor === 'case') { diagnostics.push(err('SN1102', '{% elsif %} inside {% case %}: use {% when %}', at(tok.loc))); break; }
            if (f.sawElse) { diagnostics.push(err('SN1109', kw === 'else' ? 'duplicate {% else %}' : '{% elsif %} after {% else %}', at(tok.loc))); break; }
            if (kw === 'elsif') {
              const e = expr(arg, tok.loc);
              const b = { test: e ?? falseTest(), body: [] as AstNode[] };
              f.node.branches.push(b);
              f.body = b.body;
            } else {
              f.node.else = [];
              f.body = f.node.else;
              f.sawElse = true;
            }
          } else if (kw === 'endif' || kw === 'endunless' || kw === 'endcase' || kw === 'endfor' || kw === 'endcapture') {
            const want = kw.slice(3);
            const f = top();
            if ((f.kind === 'if' ? f.flavor : f.kind) !== want) { diagnostics.push(err('SN1102', `{% ${kw} %} without matching {% ${want} %}`, at(tok.loc))); break; }
            if (f.kind === 'if' && f.flavor === 'case' && f.node.branches.length === 0) {
              if (f.node.else) { f.node.branches.push({ test: { k: 'lit', v: true }, body: f.node.else }); delete f.node.else; } else f.node.branches.push({ test: falseTest(), body: [] });
            }
            stack.pop();
          } else if (kw === 'for') {
            const h = parseFor(arg);
            if ('error' in h) { diagnostics.push(err('SN1105', `invalid for: ${h.error}`, at(tok.loc))); break; }
            const node: Extract<AstNode, { t: 'for' }> = {
              t: 'for', as: h.as, src: h.src,
              ...(h.limit !== undefined ? { limit: h.limit } : {}), ...(h.limitExpr ? { limitExpr: h.limitExpr } : {}),
              ...(h.offset !== undefined ? { offset: h.offset } : {}), ...(h.offsetExpr ? { offsetExpr: h.offsetExpr } : {}),
              ...(h.reversed ? { reversed: true } : {}), body: [], loc: tok.loc,
            };
            push(node);
            stack.push({ kind: 'for', node, body: node.body });
          } else if (kw === 'assign') {
          const am = /^([A-Za-z_][A-Za-z0-9_]*)\s*=(?!=)\s*(.+)$/s.exec(arg);
          if (!am) { diagnostics.push(err('SN1113', "expected {% assign name = expression %}", at(tok.loc))); break; }
          const value = expr(am[2]!, tok.loc);
          if (value) push({ t: 'assign', name: am[1]!, value, loc: tok.loc });
        } else if (kw === 'capture') {
          if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(arg)) { diagnostics.push(err('SN1113', "expected {% capture name %} ... {% endcapture %}", at(tok.loc))); stack.push({ kind: 'capture', node: { t: 'capture', name: '_', body: [], loc: tok.loc }, body: [] }); break; }
          const node: Extract<AstNode, { t: 'capture' }> = { t: 'capture', name: arg, body: [], loc: tok.loc };
          push(node);
          stack.push({ kind: 'capture', node, body: node.body });
        } else if (kw === 'break' || kw === 'continue') {
            if (arg) diagnostics.push(err('SN1105', `{% ${kw} %} takes no arguments`, at(tok.loc)));
            if (!stack.some((fr) => fr.kind === 'for' && !fr.sawElse)) { diagnostics.push(err('SN1112', `{% ${kw} %} outside {% for %}`, at(tok.loc))); break; }
            push({ t: kw, loc: tok.loc });
          } else if (kw === 'render') {
            const m = /^'([a-z0-9-]+)'\s*(?:,\s*(.*))?$/.exec(arg);
            if (!m) { diagnostics.push(err('SN1105', "expected {% render 'name', key: expr %}", at(tok.loc))); break; }
            const args: Record<string, Expr> = {};
            for (const pair of splitArgs(m[2] ?? '')) {
              const pm = /^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(.+)$/.exec(pair);
              const e = pm ? expr(pm[2]!, tok.loc) : undefined;
              if (pm && e) args[pm[1]!] = e; else if (!pm) diagnostics.push(err('SN1105', `invalid render argument '${pair}'`, at(tok.loc)));
            }
            push({ t: 'render', snippet: m[1]!, args, loc: tok.loc });
          } else {
            diagnostics.push(err('SN1106', `unknown directive {% ${kw} %}; directives are ${DIRECTIVES}`, at(tok.loc)));
          }
          break;
        }
    }
  }
  for (const f of stack.slice(1)) {
    if (f.kind === 'if' || f.kind === 'for' || f.kind === 'capture') diagnostics.push(err('SN1101', `{% ${f.kind === 'if' ? f.flavor : f.kind} %} is never closed`, at(f.node.loc)));
    else if (f.kind === 'el') diagnostics.push(err('SN1101', `<${f.node.tag}> is never closed`, at(f.node.loc)));
  }
  // indentation and line breaks HTML would not render are not part of the IR
  return { nodes: normalizeWhitespace(root.body), schema, diagnostics };
}
