import { escapeAttr } from '@hekana/sneferu-core';
import { INSPECTOR_CSS, INSPECTOR_JS } from './inspector-client';

export interface InspectorShell { token: string; themeId: string; path: string; locale: 'ar' | 'en'; locales: readonly string[]; widths: { mobile: number; desktop: number } }

/** Inline JSON for a script tag: `<`, U+2028 and U+2029 cannot end the script early. */
export const scriptJson = (v: unknown): string => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

/**
 * The inspector shell. It is its own page: the theme is shown in iframes that load the
 * normal dev pages, so nothing of the toolbar or panel is ever part of the theme output.
 */
export function inspectorPage(s: InspectorShell): string {
  const loc = (l: 'ar' | 'en', label: string) => (s.locales.includes(l) ? `<button type="button" data-loc="${l}" aria-pressed="false">${label}</button>` : '');
  return `<!doctype html><html lang="en" dir="ltr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<title>${escapeAttr(s.themeId)} · Sneferu inspector</title><style>${INSPECTOR_CSS}</style></head><body>` +
    `<div id="bar"><span class="name" id="title">${escapeAttr(s.themeId)}</span>` +
    `<form id="go" class="grp"><input id="path" aria-label="Page path" spellcheck="false" autocomplete="off"></form>` +
    `<div class="grp seg" role="group" aria-label="View"><button type="button" data-view="desktop" aria-pressed="false">Desktop</button><button type="button" data-view="mobile" aria-pressed="false">Mobile</button><button type="button" data-view="both" aria-pressed="false">Both</button></div>` +
    `<div class="grp seg" role="group" aria-label="Language">${loc('ar', 'العربية')}${loc('en', 'English')}</div>` +
    `<button type="button" class="btn" id="ov" aria-pressed="true">Sections</button>` +
    `<button type="button" class="btn" id="png">Save PNG</button><button type="button" class="btn" id="all">Save all four</button>` +
    `<span id="status" role="status"></span></div>` +
    `<div id="main"><div id="stage"></div><aside id="panel" aria-label="Details"></aside></div>` +
    `<script>window.__SNF=${scriptJson({ token: s.token, path: s.path, locale: s.locale, widths: s.widths })}</script><script>${INSPECTOR_JS}</script></body></html>`;
}
