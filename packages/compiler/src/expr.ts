import { FILTERS, LOOKUPS, MAX_NAMED_ARGS, isSettingPath, type Expr, type FilterName, type LookupName } from '@hekana/sneferu-core';

type Tok = { k: 'id' | 'str' | 'num' | 'op' | 'punc'; v: string };
const FILTER_SET = new Set<string>(FILTERS);
const LOOKUP_SET = new Set<string>(LOOKUPS);

function tokenize(src: string): Tok[] | string {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i]!;
    if (/\s/.test(c)) { i++; continue; }
    if (c === "'" || c === '"') {
      const end = src.indexOf(c, i + 1);
      if (end === -1) return 'unterminated string';
      out.push({ k: 'str', v: src.slice(i + 1, end) }); i = end + 1; continue;
    }
    const num = /^-?\d+(\.\d+)?/.exec(src.slice(i));
    if (num && !/[A-Za-z_]/.test(src[i + num[0].length] ?? '')) { out.push({ k: 'num', v: num[0] }); i += num[0].length; continue; }
    const id = /^[A-Za-z_][A-Za-z0-9_-]*/.exec(src.slice(i));
    if (id) { out.push({ k: 'id', v: id[0] }); i += id[0].length; continue; }
    const op = /^(==|!=|>=|<=|>|<)/.exec(src.slice(i));
    if (op) { out.push({ k: 'op', v: op[0] }); i += op[0].length; continue; }
    if ('.[]()|:,'.includes(c)) { out.push({ k: 'punc', v: c }); i++; continue; }
    return `unexpected character '${c}'`;
  }
  return out;
}

class P {
  i = 0;
  constructor(private readonly t: Tok[]) {}
  peek(o = 0) { return this.t[this.i + o]; }
  eat(k?: Tok['k'], v?: string): Tok {
    const t = this.t[this.i];
    if (!t || (k && t.k !== k) || (v !== undefined && t.v !== v)) throw new Error(`expected ${v ?? k ?? 'token'}${t ? ` but found '${t.v}'` : ' at end'}`);
    this.i++; return t;
  }
  is(k: Tok['k'], v?: string) { const t = this.peek(); return !!t && t.k === k && (v === undefined || t.v === v); }
  done() { return this.i >= this.t.length; }

  expr(): Expr {
    let e = this.or();
    while (this.is('punc', '|')) {
      this.eat('punc', '|');
      const name = this.eat('id').v;
      if (!FILTER_SET.has(name)) throw new Error(`unknown filter '${name}'`);
      const args: Expr[] = [];
      const named: Record<string, Expr> = Object.create(null) as Record<string, Expr>;
      if (this.is('punc', ':')) {
        this.eat();
        this.argList(args, named, name === 't' ? 'the t filter' : undefined);
      }
      e = { k: 'filter', name: name as FilterName, input: e, args, ...(Object.keys(named).length ? { named: { ...named } } : {}) };
    }
    return e;
  }
  or(): Expr { let a = this.and(); while (this.is('id', 'or')) { this.eat(); a = { k: 'or', a, b: this.and() }; } return a; }
  and(): Expr { let a = this.not(); while (this.is('id', 'and')) { this.eat(); a = { k: 'and', a, b: this.not() }; } return a; }
  not(): Expr { if (this.is('id', 'not')) { this.eat(); return { k: 'not', a: this.cmp() }; } return this.cmp(); }
  cmp(): Expr {
    const a = this.primary();
    if (this.is('op')) { const op = this.eat('op').v as '=='; return { k: 'cmp', op, a, b: this.primary() }; }
    if (this.is('id', 'contains')) { this.eat(); return { k: 'cmp', op: 'contains', a, b: this.primary() }; }
    return a;
  }
  /** `a, b, name: c`: positional first, then `name: value` (only where the caller allows named arguments). */
  argList(args: Expr[], named: Record<string, Expr>, allowNamedFor: string | undefined): void {
    do {
      const k = this.peek();
      if (k?.k === 'id' && this.peek(1)?.k === 'punc' && this.peek(1)?.v === ':') {
        if (!allowNamedFor) throw new Error(`named arguments (${k.v}: ...) are only for t, as in 'cart.items' | t: count: n`);
        this.eat(); this.eat('punc', ':');
        if (Object.hasOwn(named, k.v)) throw new Error(`argument '${k.v}' is given twice`);
        if (Object.keys(named).length >= MAX_NAMED_ARGS) throw new Error(`${allowNamedFor} takes at most ${MAX_NAMED_ARGS} named arguments`);
        if (k.v === '__proto__') throw new Error("'__proto__' is not an argument name");
        named[k.v] = this.primary();
      } else {
        if (Object.keys(named).length) throw new Error('positional arguments come before named ones');
        args.push(this.primary());
      }
    } while (this.is('punc', ',') && this.eat());
  }

  primary(): Expr {
    const t = this.peek();
    if (!t) throw new Error('unexpected end');
    if (t.k === 'str') { this.eat(); return { k: 'lit', v: t.v }; }
    if (t.k === 'num') { this.eat(); return { k: 'lit', v: Number(t.v) }; }
    if (t.k === 'punc' && t.v === '(') { this.eat(); const e = this.expr(); this.eat('punc', ')'); return e; }
    if (t.k === 'id') {
      if (t.v === 'true' || t.v === 'false') { this.eat(); return { k: 'lit', v: t.v === 'true' }; }
      if (t.v === 'nil') { this.eat(); return { k: 'lit', v: null }; }
      if (this.peek(1)?.k === 'punc' && this.peek(1)?.v === '(') {
        if (!LOOKUP_SET.has(t.v)) throw new Error(`'${t.v}' is not callable`);
        this.eat(); this.eat('punc', '(');
        const args: Expr[] = [];
        const lookupNamed: Record<string, Expr> = Object.create(null) as Record<string, Expr>;
        if (t.v === 'collection' || t.v === 'product' || t.v === 'menu' || t.v === 'page' || t.v === 'products') args.push(this.handleArg(t.v));
        else if (t.v === 'collections') { if (!this.is('punc', ')')) args.push(this.handleArg('collections')); }
        else if (t.v === 'url') {
          if (this.is('punc', ')')) throw new Error('url() takes one argument: a path or an expression');
          args.push(this.expr());
          if (!this.is('punc', ')')) throw new Error('url() takes one argument: a path or an expression');
        }
        else if (t.v === 't' && !this.is('punc', ')')) {
          if (this.peek()?.k !== 'str') throw new Error("t() takes literal arguments: the key as a quoted string, then optional name: value arguments");
          args.push(this.primary());
          if (this.is('punc', ',')) { this.eat(); this.argList([], lookupNamed, 't()'); }
        }
        else if (!this.is('punc', ')')) {
          do { const a = this.peek(); if (!a || (a.k !== 'str' && a.k !== 'num')) throw new Error(`${t.v}() takes literal arguments`); args.push(this.primary()); } while (this.is('punc', ',') && this.eat());
        }
        this.eat('punc', ')');
        const lookup: Expr = { k: 'lookup', fn: t.v as LookupName, args, ...(Object.keys(lookupNamed).length ? { named: { ...lookupNamed } } : {}) };
        const p = this.tail();
        return p.length ? { k: 'path', p, from: lookup } : lookup;
      }
      this.eat();
      return { k: 'path', p: [t.v, ...this.tail()] };
    }
    throw new Error(`unexpected '${t.v}'`);
  }
  /** The one argument of collection(), product() and menu(): a handle literal or a setting path of that type. */
  handleArg(fn: 'collection' | 'product' | 'menu' | 'page' | 'products' | 'collections'): Expr {
    const bad = new Error(fn === 'products' ? 'products() takes a product_list setting' : fn === 'collections' ? 'collections() takes no arguments or a collection_list setting' : `${fn}() takes a handle or a ${fn} setting`);
    const a = this.peek();
    let arg: Expr;
    if (a?.k === 'str' && fn !== 'products' && fn !== 'collections') { this.eat(); arg = { k: 'lit', v: a.v }; }
    else if (a?.k === 'id' && !(this.peek(1)?.k === 'punc' && this.peek(1)?.v === '(')) {
      this.eat();
      let p: (string | number)[];
      try { p = [a.v, ...this.tail()]; } catch { throw bad; }
      if (!isSettingPath(p)) throw bad;
      arg = { k: 'path', p };
    } else throw bad;
    if (!this.is('punc', ')')) throw bad;
    return arg;
  }
  tail(): (string | number)[] {
    const p: (string | number)[] = [];
    for (;;) {
      if (this.is('punc', '.')) { this.eat(); p.push(this.eat('id').v); continue; }
      if (this.is('punc', '[')) { this.eat(); const n = this.eat('num').v; if (!/^\d+$/.test(n)) throw new Error('index must be a whole number'); p.push(Number(n)); this.eat('punc', ']'); continue; }
      if (this.is('punc', '(')) throw new Error('method calls are not allowed');
      return p;
    }
  }
}

export { isSettingPath } from '@hekana/sneferu-core';

export function parseExpr(src: string): { expr?: Expr; error?: string } {
  const toks = tokenize(src);
  if (typeof toks === 'string') return { error: toks };
  if (toks.length === 0) return { error: 'empty expression' };
  try {
    const p = new P(toks);
    const expr = p.expr();
    if (!p.done()) return { error: `unexpected '${p.peek()!.v}'` };
    return { expr };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export interface ForHead { as: string; src: Expr; limit?: number; limitExpr?: Expr; offset?: number; offsetExpr?: Expr; reversed?: boolean }

const FOR_USAGE = "expected 'name in expression [limit: n] [offset: n] [reversed]'";
const MODIFIER_AT = /^(?:(?:limit|offset)\s*:|reversed(?![A-Za-z0-9_.-]))/;

/** Split a for header into its variable, list expression and modifier text. */
export function splitForHead(src: string): { as: string; expr: string; tail: string } | undefined {
  const m = /^([A-Za-z_][A-Za-z0-9_]*)\s+in\s+([\s\S]+)$/.exec(src.trim());
  if (!m) return undefined;
  const rest = m[2]!;
  let cut = rest.length;
  let quote = '';
  for (let k = 0; k < rest.length; k++) {
    const c = rest[k]!;
    if (quote) { if (c === quote) quote = ''; continue; }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (k > 0 && /\s/.test(rest[k - 1]!) && MODIFIER_AT.test(rest.slice(k))) { cut = k; break; }
  }
  return { as: m[1]!, expr: rest.slice(0, cut).trim(), tail: rest.slice(cut).trim() };
}

/** The header of `{% for x in list limit: 4 offset: 2 reversed %}`. */
export function parseFor(src: string): ForHead | { error: string } {
  const h = splitForHead(src);
  if (!h) return { error: FOR_USAGE };
  const r = parseExpr(h.expr);
  if (!r.expr) return { error: r.error ?? 'invalid expression' };
  const head: ForHead = { as: h.as, src: r.expr };
  let tail = h.tail;
  const seen = new Set<string>();
  while (tail) {
    const mm = /^(limit|offset)\s*:\s*(\S+)\s*/.exec(tail);
    if (mm) {
      const name = mm[1] as 'limit' | 'offset';
      if (seen.has(name)) return { error: `'${name}' is given twice` };
      seen.add(name);
      const v = mm[2]!;
      if (/^\d+$/.test(v)) head[name] = Number(v);
      else {
        const p = /^[A-Za-z_][A-Za-z0-9_-]*(\.[A-Za-z_][A-Za-z0-9_-]*)*$/.test(v) ? v.split('.') : [];
        if (!isSettingPath(p)) return { error: `${name} must be a whole number or a setting (section.settings.x, block.settings.x or settings.x)` };
        head[name === 'limit' ? 'limitExpr' : 'offsetExpr'] = { k: 'path', p };
      }
      tail = tail.slice(mm[0].length).trim();
      continue;
    }
    const rv = /^reversed\s*/.exec(tail);
    if (rv) {
      if (seen.has('reversed')) return { error: "'reversed' is given twice" };
      seen.add('reversed');
      head.reversed = true;
      tail = tail.slice(rv[0].length).trim();
      continue;
    }
    return { error: `unexpected '${tail.split(/\s+/)[0]}'; ${FOR_USAGE}` };
  }
  return { as: head.as, src: head.src, limit: head.limit, limitExpr: head.limitExpr, offset: head.offset, offsetExpr: head.offsetExpr, reversed: head.reversed };
}
