import { err, type Diagnostic } from './diagnostics';
import { normalizeLabel, type Label } from './labels';

/**
 * Setting groups: how the editor folds a long list of settings into labelled,
 * collapsible sections. A schema (or `theme.json`) declares them under
 * `settingGroups`, and a setting joins one with `"group": "<id>"`.
 *
 *     "settingGroups": {
 *       "layout": { "label": { "en": "Layout", "ar": "التخطيط" }, "description": { "en": "Columns and spacing" }, "collapsed": true }
 *     }
 */
export interface SettingGroup {
  label: Label;
  description?: Label;
  /** Start folded in the editor. Every group can be opened and closed. Default `false`. */
  collapsed: boolean;
}

export const MAX_SETTING_GROUPS = 24;
const GROUP_ID = /^[a-z][a-z0-9_-]{0,31}$/;
const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Normalises declared groups. Errors are SN3067, each naming the file and the group. */
export function normalizeSettingGroups(raw: unknown, at: { file?: string }, where = 'settingGroups'): { groups: Record<string, SettingGroup>; diagnostics: Diagnostic[] } {
  const diagnostics: Diagnostic[] = [];
  const groups: Record<string, SettingGroup> = {};
  if (raw === undefined) return { groups, diagnostics };
  const bad = (msg: string) => diagnostics.push(err('SN3067', `${at.file ?? ''}${at.file ? ': ' : ''}${msg}`, at));
  if (!isRec(raw)) { bad(`${where} must be an object of groups`); return { groups, diagnostics }; }
  const entries = Object.entries(raw);
  if (entries.length > MAX_SETTING_GROUPS) bad(`${where} has ${entries.length} groups; the most is ${MAX_SETTING_GROUPS}`);
  for (const [id, g] of entries.slice(0, MAX_SETTING_GROUPS)) {
    const p = `${where}.${id.slice(0, 40)}`;
    if (!GROUP_ID.test(id)) { bad(`${p}: the id must be lower-case letters, digits, "_" and "-", starting with a letter`); continue; }
    if (!isRec(g)) { bad(`${p}: must be an object with a label`); continue; }
    const label = normalizeLabel(g.label);
    if (!label) { bad(`${p}.label: must be a string or { "en", "ar"? }`); continue; }
    let description: Label | undefined;
    if (g.description !== undefined) {
      description = normalizeLabel(g.description);
      if (!description) { bad(`${p}.description: must be a string or { "en", "ar"? }`); continue; }
    }
    if (g.collapsed !== undefined && typeof g.collapsed !== 'boolean') { bad(`${p}.collapsed: must be true or false`); continue; }
    for (const k of Object.keys(g)) if (!['label', 'description', 'collapsed'].includes(k)) bad(`${p}.${k.slice(0, 30)}: is not a group key; use label, description, collapsed`);
    groups[id] = { label, ...(description ? { description } : {}), collapsed: g.collapsed === true };
  }
  return { groups, diagnostics };
}
