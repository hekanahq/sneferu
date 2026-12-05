export const EVENT_SECTION_SELECT = 'hk:section-select';
export const EVENT_SECTION_DESELECT = 'hk:section-deselect';
export const EVENT_BLOCK_SELECT = 'hk:block-select';
export const EVENT_BLOCK_DESELECT = 'hk:block-deselect';

export const EDITOR_EVENTS = [EVENT_SECTION_SELECT, EVENT_SECTION_DESELECT, EVENT_BLOCK_SELECT, EVENT_BLOCK_DESELECT] as const;

const ID = /^[A-Za-z0-9_-]{1,64}$/;
interface Sel { section: string; block?: string }

/** The theme editor's own message (the same shape as `editor-protocol`), or null for anything else. */
function parseSelect(data: unknown): Sel | 'clear' | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  if (d.tag !== 'hk:editor' || d.dir !== 'from-editor') return null;
  if (d.type === 'clear') return 'clear';
  if (d.type !== 'select' || typeof d.node !== 'object' || d.node === null) return null;
  const n = d.node as Record<string, unknown>;
  if (typeof n.section !== 'string' || !ID.test(n.section)) return null;
  if (n.block !== undefined && !(typeof n.block === 'string' && ID.test(n.block))) return null;
  return { section: n.section, ...(typeof n.block === 'string' ? { block: n.block } : {}) };
}

/**
 * Turns the theme editor's select and clear messages into DOM events that theme code can listen
 * for: `hk:section-select`, `hk:section-deselect`, `hk:block-select` and `hk:block-deselect`,
 * dispatched on the section or block element (they bubble), with `detail.sectionId` and, for a
 * block, `detail.blockId`. Call it only inside the editor's preview frame: it does nothing unless
 * the message comes from the parent window, and a live storefront never calls it.
 */
export function installEditorHooks(win: Window & typeof globalThis, parent: Window | null = win.parent): () => void {
  if (!parent || parent === win) return () => {};
  const doc = win.document;
  let current: Sel | null = null;

  const sectionEl = (id: string): Element | null => doc.querySelector(`[data-hk-section="${id}"]`);
  const blockEl = (s: Sel): Element | null => (s.block ? (sectionEl(s.section)?.querySelector(`[data-hk-block="${s.block}"]`) ?? null) : null);
  const fire = (el: Element | null, type: string, s: Sel): void => {
    if (!el) return;
    el.dispatchEvent(new win.CustomEvent(type, { bubbles: true, detail: Object.freeze({ sectionId: s.section, ...(s.block ? { blockId: s.block } : {}) }) }));
  };
  const leave = (s: Sel | null, next: Sel | null): void => {
    if (!s) return;
    if (s.block && !(next && next.section === s.section && next.block === s.block)) fire(blockEl(s), EVENT_BLOCK_DESELECT, s);
    if (!next || next.section !== s.section) fire(sectionEl(s.section), EVENT_SECTION_DESELECT, { section: s.section });
  };
  const enter = (s: Sel, prev: Sel | null): void => {
    if (!prev || prev.section !== s.section) fire(sectionEl(s.section), EVENT_SECTION_SELECT, { section: s.section });
    if (s.block && !(prev && prev.section === s.section && prev.block === s.block)) fire(blockEl(s), EVENT_BLOCK_SELECT, s);
  };

  const onMessage = (e: MessageEvent): void => {
    if (e.source !== parent) return;
    const m = parseSelect(e.data);
    if (m === null) return;
    const prev = current;
    const next = m === 'clear' ? null : m;
    leave(prev, next);
    if (next) enter(next, prev);
    current = next;
  };
  win.addEventListener('message', onMessage);
  return () => win.removeEventListener('message', onMessage);
}
