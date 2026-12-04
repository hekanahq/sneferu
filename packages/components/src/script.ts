import { SCRIPT_LOADS, jsonAttr, remoteScriptUrl, scriptName, toStr, type HkTag, type ScriptLoad } from '@hekana/sneferu-core';

const L = (ar: string, en: string) => ({ ar, en });

/**
 * A theme script. It renders an inert marker; the controller loads the module after the page is ready,
 * inside a try/catch, so a script that throws never reaches the core runtime.
 * Nothing renders when the host turned theme scripts off (checkout, safe mode, kill switch).
 */
export const hkScript: HkTag = {
  name: 'hk-script',
  version: 1,
  category: 'control',
  props: {
    src: { type: 'text', label: L('مسار السكربت (assets/x.js)', 'Script path (assets/x.js, or an https URL on allowedScriptHosts)'), required: true, maxLength: 300 },
    load: { type: 'select', label: L('وقت التحميل', 'When to load'), options: [...SCRIPT_LOADS], default: 'defer' },
  },
  allowedParents: '*', allowedChildren: [], responsive: [], bindable: [], controller: 'theme-script',
  editor: { label: L('سكربت', 'Script'), group: 'control', insertable: false },
  render(p, c) {
    if (c.themeScripts === false) return '';
    const raw = toStr(p.src).trim();
    const remote = remoteScriptUrl(raw);
    const url = remote ? remote.href : /\.js$/.test(raw) && c.assetUrl ? c.assetUrl(raw) : '';
    if (!url) return '';
    const load = SCRIPT_LOADS.includes(p.load as ScriptLoad) ? (p.load as ScriptLoad) : 'defer';
    return `<span hidden data-hk-controller="theme-script" data-hk-config="${jsonAttr({ src: url, name: scriptName(raw), load })}"></span>`;
  },
};
