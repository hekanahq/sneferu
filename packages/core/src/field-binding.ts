/**
 * Field-level provenance for the live visual inspector.
 *
 * The editor wants to map a clicked DOM element back to the exact Sneferu
 * setting that produced it, so clicking rendered text/image/etc. can focus the
 * right inspector field. The runtime cannot know a DOM element's setting from
 * the HTML alone, but it DOES know, per IR element node, which section / block /
 * theme setting an interpolation or bound attribute reads from.
 *
 * `fieldKeyOf` inspects a single `el` IR node and, when that element is bound to
 * exactly one setting in an unambiguous way, returns the setting key so the
 * renderer can emit an additive `data-hk-field="<key>"` attribute on that
 * element. Ambiguous or unbound elements return `null` and get no attribute —
 * this is purely additive and never changes existing rendered output.
 */
import type { Expr, IRAttr, IRNode } from './ir';
import { isSettingPath } from './ir-validate';

/** The setting key referenced by a direct setting path, or `null`.
 * `section.settings.x` / `block.settings.x` → `x`; `settings.x` → `x`. */
export function settingKeyOfPath(p: readonly (string | number)[]): string | null {
  if (!isSettingPath(p)) return null;
  const key = p[0] === 'settings' ? p[1] : p[2];
  return typeof key === 'string' ? key : null;
}

/** The setting key an expression reads, iff it is a bare setting path with no
 * `from` base (so the element's whole value comes from that one setting). */
export function settingKeyOfExpr(e: Expr): string | null {
  if (e.k !== 'path' || e.from !== undefined) return null;
  return settingKeyOfPath(e.p);
}

/** The setting key a bound attribute reads, iff the attribute's value is exactly
 * one setting-path expression (no surrounding literal text, no concatenation). */
function settingKeyOfAttr(attr: IRAttr): string | null {
  const only = attr.parts.length === 1 ? attr.parts[0] : undefined;
  return only === undefined || typeof only === 'string' ? null : settingKeyOfExpr(only);
}

/**
 * The single setting key an `el` node is bound to, or `null` when there is none
 * or the binding is ambiguous (more than one distinct setting).
 *
 * Considers:
 *  - the element's bound attributes (e.g. `src`, `alt`, `href`), and
 *  - a lone `text` child whose whole value is a setting interpolation.
 *
 * Returning `null` on ambiguity keeps the mapping precise: the editor only ever
 * gets a `data-hk-field` when it unambiguously identifies one setting.
 */
export function fieldKeyOf(node: IRNode): string | null {
  if (node.k !== 'el') return null;
  let found: string | null = null;
  const consider = (key: string | null): boolean => {
    if (key === null) return true;
    if (found === null) {
      found = key;
      return true;
    }
    return found === key;
  };

  for (const attr of node.attrs ?? []) {
    if (!consider(settingKeyOfAttr(attr))) return null;
  }

  // A lone text child whose entire value is a setting interpolation.
  const children = Array.isArray(node.children) ? node.children : [];
  const only = children.length === 1 ? children[0] : undefined;
  if (only !== undefined && only.k === 'text') {
    if (!consider(settingKeyOfExpr(only.e))) return null;
  }

  return found;
}

/**
 * The setting an element's text *is*, for inline (on-canvas) text editing.
 *
 * Maps only an element whose single child is a bare setting output
 * (`{{ section.settings.x }}` / `{{ block.settings.x }}`, no filter and no
 * literal text around it), so the element's text content is exactly the
 * setting's value and can be written back as typed. Attribute bindings (`src`,
 * `href`) never map: their value is not the element's text. `keyOf` lets a
 * renderer also resolve snippet arguments that pass a setting through.
 */
export function textFieldKeyOf(node: IRNode, keyOf: (e: Expr) => string | null = settingKeyOfExpr): string | null {
  if (node.k !== 'el' || node.void) return null;
  const only = node.children.length === 1 ? node.children[0] : undefined;
  return only !== undefined && only.k === 'text' ? keyOf(only.e) : null;
}
