import { alignmentRules, err, isResponsiveValue, LIMITS, MAX_ASSIGNS, RESERVED_NAMES, escapeAttr, escapeText, safeToken, safeUrl, settingKeyOfExpr, svgCase, textFieldKeyOf, toStr, type Diagnostic, type Expr, type IRNode, type IRValue, type TagRegistry } from '@hekana/sneferu-core';
import type { RenderContext, Scope } from './context';
import { evaluate, themeAssetUrl, truthy } from './evaluate';
import { translate } from './translate';
import { resolveUrl } from './url';
import { Budget } from './budget';
import { cap } from './filters-lib';

/** Names a scope got through assign/capture (a hidden key, so snippets can leave them out). */
const ASSIGNED = Symbol('hk.assigned');
type Assigned = Set<string>;
const assignedOf = (scope: Scope): Assigned | undefined => (scope as unknown as Record<symbol, Assigned | undefined>)[ASSIGNED];

function setVar(scope: Scope, name: string, value: unknown, env: Env): void {
  const s = scope as unknown as Record<string | symbol, unknown>;
  let names = s[ASSIGNED] as Assigned | undefined;
  if (!names) { names = new Set(); s[ASSIGNED] = names; }
  if (!names.has(name) && names.size >= MAX_ASSIGNS) { reportOnce(env, 'SN4015', `more than ${MAX_ASSIGNS} variables assigned in one scope; '${name}' is not set`); return; }
  names.add(name);
  s[name] = typeof value === 'string' ? cap(value) : value;
}
export { Budget } from './budget';

/** A loop limit read from a setting: a whole number clamped to 1..loopMax, anything else the default. */
export function clampLimit(v: unknown): number {
  if (typeof v !== 'number' && (typeof v !== 'string' || v.trim() === '')) return LIMITS.loopDefault;
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 ? Math.min(n, LIMITS.loopMax) : LIMITS.loopDefault;
}

export function clampOffset(v: unknown): number {
  if (typeof v !== 'number' && (typeof v !== 'string' || v.trim() === '')) return 0;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? Math.min(n, LIMITS.loopMax * 4) : 0;
}

const isPart = (c: IRNode): c is Extract<IRNode, { k: 'comp' }> => c.k === 'comp' && c.tag === 'hk-part';
/** A part's name is static only; an expression never matches. */
const partName = (c: Extract<IRNode, { k: 'comp' }>): string | undefined => {
  const v = Object.hasOwn(c.props, 'name') ? c.props.name : undefined;
  return v && v.k === 'static' && typeof v.v === 'string' ? v.v : undefined;
};

export interface Env {
  ctx: RenderContext; registry: TagRegistry; snippets: Record<string, IRNode[]>;
  slots: Record<string, () => string>; budget: Budget; css: string[]; controllers: Set<string>;
  diagnostics: Diagnostic[]; ids: { n: number; prefix?: string }; depth: number; include: number;
  /** Rules written through cssOnce on this page (shared constant rules such as the icon flip). Other css() output is never deduplicated. */
  cssOnce?: Set<string>;
  /** Block definitions; when present, <hk-block of="…"/> renders them with the caller's env. */
  blocks?: Record<string, { ir: IRNode[] }>;

  /** Emit additive `data-hk-field` for the visual inspector; off in production. */
  inspect?: boolean;
  /** Inspect only: 'anchored' when the parent element already carries the text's
   *  `data-hk-field`; 'raw' inside svg, title, option and other elements where a
   *  wrapping span is not allowed. */
  inspectText?: 'anchored' | 'raw';
  /** Inspect only: snippet arguments that pass a setting straight through, by name. */
  inspectAlias?: Readonly<Record<string, string>>;
  /** Renders a shared section group (<hk-section-group name="header" />). Set only for the layout; absent, the tag prints nothing and reports SN4013 once. */
  group?: (name: string) => string;
  /** Set by `{% break %}` (2) and `{% continue %}` (1) so the loop stops the current pass. */
  loopCtl?: { s: 0 | 1 | 2 };
}

/** Own-property lookup: author/merchant strings must never reach Object.prototype. */
export function own<T>(obj: Record<string, T> | undefined, key: string): T | undefined {
  return obj && Object.hasOwn(obj, key) ? obj[key] : undefined;
}

function noteExceeded(env: Env): void {
  const b = env.budget;
  if (b.exceeded && !b.reported) { b.reported = true; env.diagnostics.push(err('SN4001', `render stopped: ${b.exceeded} budget exceeded`)); }
}

const tr = (env: Env, key: string): string => translate(env.ctx, key);

function resolveValue(v: IRValue, scope: Scope, env: Env): unknown {
  if (v.k === 'static') return v.v;
  if (v.k === 'expr') return evaluate(v.e, scope, env.ctx);
  const out: Record<string, unknown> = {};
  for (const bp of ['base', 'tablet', 'mobile'] as const) {
    const part = v[bp];
    if (part) out[bp] = resolveValue(part, scope, env);
  }
  // A responsive setting ({ base, tablet, desktop, mobile }) given as the plain attribute: its own
  // keys are the breakpoints. A `tablet-` or `mobile-` attribute on the same tag still wins.
  if (isResponsiveValue(out.base)) {
    const { base: whole, ...own } = out;
    return { ...(whole as Record<string, unknown>), ...own };
  }
  return out;
}

/** Push a diagnostic at most once per page. */
function reportOnce(env: Env, code: string, message: string): void {
  if (env.budget.once(code)) env.diagnostics.push(err(code, message));
}

// Inline-editing anchors (inspect mode only). A `data-hk-field` marks an element
// whose text content is exactly one setting's value, so an editor can make it
// editable and write the typed text back to that setting.
const NO_SPAN = new Set(['svg', 'math', 'title', 'textarea', 'option', 'optgroup', 'select', 'datalist', 'script', 'style', 'noscript', 'template', 'iframe']);
const fieldAttr = (key: string): string => ` data-hk-field="${escapeAttr(key)}"`;
/** The setting an output expression prints as-is: a setting path, or a snippet argument that passed one through. */
function inspectKey(e: Expr, env: Env): string | null {
  const direct = settingKeyOfExpr(e);
  if (direct !== null) return direct;
  if (e.k !== 'path' || e.from !== undefined || e.p.length !== 1 || typeof e.p[0] !== 'string') return null;
  const alias = env.inspectAlias;
  return alias && Object.hasOwn(alias, e.p[0]) ? alias[e.p[0]]! : null;
}
/** A component whose prop prints a setting as the whole text of one element: anchor that element. */
function anchorComponent(n: Extract<IRNode, { k: 'comp' }>, props: Record<string, unknown>, out: string, env: Env): string {
  let html = out;
  for (const [name, v] of Object.entries(n.props)) {
    if (v.k !== 'expr') continue;
    const key = inspectKey(v.e, env);
    const val = props[name];
    if (key === null || typeof val !== 'string' || val.trim() === '') continue;
    const text = escapeText(val).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const hits = [...html.matchAll(new RegExp(`<([a-zA-Z][\\w-]*)([^<>]*)>${text}</\\1>`, 'g'))];
    const h = hits.length === 1 ? hits[0]! : undefined;
    if (!h || NO_SPAN.has(h[1]!.toLowerCase()) || h[2]!.includes(' data-hk-field="')) continue;
    const at = h.index! + 1 + h[1]!.length + h[2]!.length;
    html = html.slice(0, at) + fieldAttr(key) + html.slice(at);
  }
  return html;
}

export function renderNodes(nodes: IRNode[], scope: Scope, env: Env): string {
  if (env.depth > env.budget.maxDepth) { reportOnce(env, 'SN4003', 'maximum nesting depth reached'); return ''; }
  let html = '';
  // add: a counted leaf write. raw: output already counted by a nested render.
  const add = (s: string): boolean => { if (env.budget.out(s.length)) { html += s; return true; } noteExceeded(env); return false; };
  const raw = (s: string) => { html += s; };
  for (const n of nodes) {
    if (env.loopCtl && env.loopCtl.s !== 0) break;
    // every node visited, of every kind, is charged: fan-out cannot outrun the budget
    if (env.budget.exceeded || !env.budget.node()) { noteExceeded(env); break; }
    switch (n.k) {
      case 'html': add(n.s); break;
      case 'text': {
        const text = escapeText(toStr(evaluate(n.e, scope, env.ctx)));
        const key = env.inspect && env.inspectText === undefined ? inspectKey(n.e, env) : null;
        add(key === null ? text : `<span${fieldAttr(key)} data-hk-inline>${text}</span>`);
        break;
      }
      case 't': add(escapeText(tr(env, n.key))); break;
      case 'el': {
        const attrs = n.attrs.map((a) => {
          if (a.parts.length === 0) return ` ${svgCase(a.name)}`;
          const raw = a.parts.map((p) => (typeof p === 'string' ? p : toStr(evaluate(p, scope, env.ctx)))).join('');
          const val = a.sink === 'url' ? safeUrl(raw) : a.sink === 'token' ? safeToken(raw) : raw;
          return ` ${svgCase(a.name)}="${escapeAttr(val)}"`;
        }).join('');
        const authored = env.inspect === true && n.attrs.some((a) => a.name === 'data-hk-field');
        const field = env.inspect && !authored && env.inspectText === undefined && !NO_SPAN.has(n.tag.toLowerCase()) ? textFieldKeyOf(n, (e) => inspectKey(e, env)) : null;
        if (!add(`<${svgCase(n.tag)}${attrs}${field === null ? '' : fieldAttr(field)}>`)) break;
        if (n.void) break;
        const kids: Env = { ...env, depth: env.depth + 1 };
        if (env.inspect) {
          if (NO_SPAN.has(n.tag.toLowerCase())) kids.inspectText = 'raw';
          else if (field !== null || authored) kids.inspectText ??= 'anchored';
        }
        raw(renderNodes(n.children, scope, kids));
        const close = `</${svgCase(n.tag)}>`;
        env.budget.force(close.length); raw(close);
        break;
      }
      case 'if': {
        const branch = n.branches.find((b) => truthy(evaluate(b.test, scope, env.ctx)));
        const body = branch ? branch.body : n.else;
        if (body) raw(renderNodes(body, scope, env));
        break;
      }
      case 'loop': {
        const src = evaluate(n.src, scope, env.ctx);
        const limit = typeof n.limit === 'number' ? n.limit : clampLimit(evaluate(n.limit, scope, env.ctx));
        const offset = n.offset === undefined ? 0 : typeof n.offset === 'number' ? n.offset : clampOffset(evaluate(n.offset, scope, env.ctx));
        const all = Array.isArray(src) ? src : [];
        for (let k = Math.min(offset, all.length); k > 0; k--) if (!env.budget.iter()) break;
        const list = all.slice(offset, offset + limit);
        if (n.reversed) list.reverse();
        if (list.length === 0 && n.else) { raw(renderNodes(n.else, scope, env)); break; }
        // The loop variable hides a snippet argument of the same name.
        const loopEnv = env.inspectAlias && Object.hasOwn(env.inspectAlias, n.as) ? { ...env, inspectAlias: Object.fromEntries(Object.entries(env.inspectAlias).filter(([k]) => k !== n.as)) } : env;
        const ctl: { s: 0 | 1 | 2 } = { s: 0 };
        const bodyEnv: Env = { ...loopEnv, loopCtl: ctl };
        const parent = Object.hasOwn(scope, 'forloop') ? { parentloop: scope.forloop } : {};
        const loopScope: Scope = { ...scope };
        for (let index = 0; index < list.length; index++) {
          if (env.budget.exceeded || !env.budget.iter()) break;
          ctl.s = 0;
          const forloop = { index: index + 1, index0: index, rindex: list.length - index, rindex0: list.length - index - 1, first: index === 0, last: index === list.length - 1, length: list.length, ...parent };
          loopScope[n.as] = list[index];
          loopScope.forloop = forloop;
          raw(renderNodes(n.body, loopScope, bodyEnv));
          if ((ctl as { s: number }).s === 2) break;
        }
        for (const k of [...(assignedOf(loopScope) ?? [])]) if (k !== n.as && k !== 'forloop') setVar(scope, k, loopScope[k], env);
        noteExceeded(env);
        break;
      }
      case 'assign': {
        if ((RESERVED_NAMES as readonly string[]).includes(n.name)) break;
        setVar(scope, n.name, evaluate(n.value, scope, env.ctx), env);
        break;
      }
      case 'capture': {
        if ((RESERVED_NAMES as readonly string[]).includes(n.name)) break;
        const text = renderNodes(n.body, scope, env);
        setVar(scope, n.name, text, env);
        break;
      }
      case 'break': if (env.loopCtl) env.loopCtl.s = 2; break;
      case 'continue': if (env.loopCtl) env.loopCtl.s = 1; break;
      case 'slot': {
        const fill = own(env.slots, n.name); if (fill) raw(fill()); break;
      }
      case 'render': {
        const body = own(env.snippets, n.snippet);
        if (!body) { env.diagnostics.push(err('SN4004', `snippet '${n.snippet}' not found`)); break; }
        if (env.include >= env.budget.maxInclude) { reportOnce(env, 'SN4002', `include depth exceeded at '${n.snippet}'`); break; }
        const args = Object.fromEntries(Object.entries(n.args).map(([k, e]) => [k, evaluate(e, scope, env.ctx)]));
        const snippetEnv: Env = { ...env, include: env.include + 1, loopCtl: undefined };
        if (env.inspect) {
          const alias: Record<string, string> = Object.assign(Object.create(null) as Record<string, string>, env.inspectAlias);
          for (const [k, e] of Object.entries(n.args)) {
            const key = inspectKey(e, env);
            if (key === null) delete alias[k]; else alias[k] = key;
          }
          snippetEnv.inspectAlias = alias;
        }
        const inherited: Scope = { ...scope };
        for (const k of assignedOf(scope) ?? []) delete inherited[k];
        delete (inherited as unknown as Record<symbol, unknown>)[ASSIGNED];
        raw(renderNodes(body, { ...inherited, ...args }, snippetEnv));
        break;
      }
      case 'comp': {
        if (n.tag === 'hk-block' && env.blocks) {
            const stat = n.props.static;
        const holder = (scope.block ?? scope.section) as { static_blocks?: unknown } | undefined;
        const b = (stat && stat.k === 'static' && typeof stat.v === 'string'
          ? (holder && typeof holder.static_blocks === 'object' && holder.static_blocks !== null && Object.hasOwn(holder.static_blocks, stat.v) ? (holder.static_blocks as Record<string, unknown>)[stat.v] : undefined)
          : evaluate(n.props.of && n.props.of.k === 'expr' ? n.props.of.e : { k: 'path', p: [] }, scope, env.ctx)) as { id?: unknown; type?: unknown } | undefined;
          if (typeof b !== 'object' || b === null) break;
          const def = typeof b.type === 'string' ? own(env.blocks, b.type) : undefined;
          if (!def) { env.diagnostics.push(err('SN4012', `block type '${toStr(b.type)}' is not in this theme`)); break; }
          if (env.include >= env.budget.maxInclude) { reportOnce(env, 'SN4002', 'block include depth exceeded'); break; }
          const blockId = toStr(b.id);
        const lay = (b as { layout?: { align?: unknown; valign?: unknown } }).layout;
        if (lay && (lay.align !== undefined || lay.valign !== undefined) && /^[A-Za-z0-9_-]{1,64}$/.test(blockId)) alignmentRules(`[data-hk-block="${blockId}"]`, lay.align, lay.valign).forEach((rule) => env.css.push(rule));
        const open = `<div data-hk-block="${escapeAttr(blockId)}">`;
          if (!add(open)) break;
          raw(renderNodes(def.ir, { ...scope, block: b }, { ...env, depth: env.depth + 1, include: env.include + 1 }));
          const close = '</div>';
          env.budget.force(close.length); raw(close);
          break;
        }
        if (n.tag === 'hk-part') break; // rendered only by its parent, through renderChildren(name)
        if (n.tag === 'hk-section-group') {
          if (!env.group) { reportOnce(env, 'SN4013', '<hk-section-group> renders only in the layout'); break; }
          const v = Object.hasOwn(n.props, 'name') ? n.props.name : undefined;
          const g = v && v.k === 'static' && typeof v.v === 'string' ? env.group(v.v) : '';
          if (g) raw(g);
          break;
        }
        const tag = env.registry.get(n.tag);
        if (!tag) { env.diagnostics.push(err('SN4005', `component ${n.tag} not available`)); break; }
        const props: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(n.props)) props[k] = resolveValue(v, scope, env);
        const id = `${env.ids.prefix ?? ''}c${++env.ids.n}`;
        if (tag.controller) env.controllers.add(tag.controller);
        let childLen = 0;
        try {
          const out = tag.render(props, {
            id, locale: env.ctx.locale, dir: env.ctx.dir, data: scope,
            css: (rule) => env.css.push(rule),
            cssOnce: (rule) => {
              const seen = env.cssOnce;
              if (seen) { if (seen.has(rule)) return; seen.add(rule); }
              env.css.push(rule);
            },
            controller: (name) => env.controllers.add(name),
            t: (key) => tr(env, key),
            url: (path) => resolveUrl(env.ctx, path), assetUrl: (path) => themeAssetUrl(env.ctx, path), themeScripts: env.ctx.disableThemeScripts !== true,
            ...(env.ctx.money === 'whole' || env.ctx.money === 'decimal' ? { money: env.ctx.money } : {}),
            renderChildren: (part?: string) => {
              const kids = part === undefined ? n.children.filter((c) => !isPart(c))
                : n.children.flatMap((c) => (isPart(c) && partName(c) === part ? c.children : []));
              const r = renderNodes(kids, scope, { ...env, depth: env.depth + 1 });
              childLen += r.length;
              return r;
            },
          });
          // children were counted by their own render; count only the component's own markup
          if (env.budget.out(Math.max(0, out.length - childLen))) raw(env.inspect && env.inspectText === undefined ? anchorComponent(n, props, out, env) : out); else noteExceeded(env);
        } catch (e) {
          env.diagnostics.push(err('SN4006', `${n.tag} failed: ${(e as Error).message}`));
        }
        break;
      }
    }
  }
  return html;
}
