/**
 * Typed editor ↔ preview postMessage protocol for the live visual inspector.
 *
 * The storefront runtime renders a preview inside an isolated iframe. The editor
 * (parent window) and the preview (iframe) talk over `window.postMessage`. This
 * module defines a framework-agnostic, discriminated-union message type for both
 * directions and a defensive validator (`parseEditorMessage`) for untrusted
 * payloads.
 *
 * Origin checks and the choice of `targetOrigin` are the CALLER's responsibility
 * (they depend on the deployment). This module only shape-validates the `data`
 * so a consumer can trust a message once `parseEditorMessage` returns non-null.
 *
 * Node identifiers (`section` / `block`) are the same stable ids the runtime
 * emits as `data-hk-section` / `data-hk-block`; `field` is the setting key the
 * runtime emits as `data-hk-field` (see `fieldKeyOf`).
 */

/** Discriminator tag carried by every protocol message, to distinguish it from
 * unrelated `postMessage` traffic sharing the same window. */
export const EDITOR_MESSAGE_TAG = 'hk:editor' as const;

/** Device presets the editor can ask the preview to emulate. */
export const EDITOR_DEVICES = ['desktop', 'tablet', 'mobile'] as const;
export type EditorDevice = (typeof EDITOR_DEVICES)[number];

/** A rectangle in the preview iframe's own coordinate space (CSS px). */
export interface PreviewRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Identifies a target element in the preview.
 *
 * - `section` — the stable section id (`data-hk-section`); always present for a
 *   concrete target.
 * - `block` — the stable block id (`data-hk-block`) when the target is a block
 *   inside the section.
 * - `field` — the bound setting key (`data-hk-field`) when the target maps to a
 *   single section/block/global setting.
 */
export interface NodeRef {
  section: string;
  block?: string;
  field?: string;
}

/* ── preview → editor ─────────────────────────────────────────────────────── */

/** The preview iframe has loaded and the inspector bridge is listening. */
export interface ReadyMessage {
  tag: typeof EDITOR_MESSAGE_TAG;
  dir: 'from-preview';
  type: 'ready';
}

/** Pointer moved over an inspectable element. */
export interface HoverMessage {
  tag: typeof EDITOR_MESSAGE_TAG;
  dir: 'from-preview';
  type: 'hover';
  node: NodeRef;
  rect?: PreviewRect;
}

/** Pointer left all inspectable elements. */
export interface BlurMessage {
  tag: typeof EDITOR_MESSAGE_TAG;
  dir: 'from-preview';
  type: 'blur';
}

/** An inspectable element was clicked / activated in the preview. */
export interface SelectFromPreviewMessage {
  tag: typeof EDITOR_MESSAGE_TAG;
  dir: 'from-preview';
  type: 'select';
  node: NodeRef;
  rect?: PreviewRect;
}

/** The preview's content size changed (e.g. after a re-render) so the editor can
 * resize the iframe / recompute overlays. */
export interface SizeChangeMessage {
  tag: typeof EDITOR_MESSAGE_TAG;
  dir: 'from-preview';
  type: 'size-change';
  width: number;
  height: number;
}

export type PreviewToEditorMessage =
  | ReadyMessage
  | HoverMessage
  | BlurMessage
  | SelectFromPreviewMessage
  | SizeChangeMessage;

/* ── editor → preview ─────────────────────────────────────────────────────── */

/** Highlight (draw an overlay around) a node without selecting it. */
export interface HighlightMessage {
  tag: typeof EDITOR_MESSAGE_TAG;
  dir: 'from-editor';
  type: 'highlight';
  node: NodeRef;
}

/** Scroll a node into view in the preview. */
export interface ScrollToMessage {
  tag: typeof EDITOR_MESSAGE_TAG;
  dir: 'from-editor';
  type: 'scroll-to';
  node: NodeRef;
  /** Optional scroll alignment hint. */
  align?: 'start' | 'center' | 'nearest';
}

/** Mark a node as the current selection in the preview. */
export interface SelectFromEditorMessage {
  tag: typeof EDITOR_MESSAGE_TAG;
  dir: 'from-editor';
  type: 'select';
  node: NodeRef;
}

/** Clear any highlight and/or selection overlays in the preview. */
export interface ClearMessage {
  tag: typeof EDITOR_MESSAGE_TAG;
  dir: 'from-editor';
  type: 'clear';
}

/** Ask the preview to emulate a device width. */
export interface SetDeviceMessage {
  tag: typeof EDITOR_MESSAGE_TAG;
  dir: 'from-editor';
  type: 'set-device';
  device: EditorDevice;
}

export type EditorToPreviewMessage =
  | HighlightMessage
  | ScrollToMessage
  | SelectFromEditorMessage
  | ClearMessage
  | SetDeviceMessage;

/** Any message in the protocol, either direction. */
export type EditorMessage = PreviewToEditorMessage | EditorToPreviewMessage;

/* ── validation ───────────────────────────────────────────────────────────── */

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isStr = (v: unknown): v is string => typeof v === 'string';

const isFiniteNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

const isDevice = (v: unknown): v is EditorDevice =>
  isStr(v) && (EDITOR_DEVICES as readonly string[]).includes(v);

function parseNodeRef(v: unknown): NodeRef | null {
  if (!isObj(v) || !isStr(v.section) || v.section === '') return null;
  const ref: NodeRef = { section: v.section };
  if (v.block !== undefined) {
    if (!isStr(v.block) || v.block === '') return null;
    ref.block = v.block;
  }
  if (v.field !== undefined) {
    if (!isStr(v.field) || v.field === '') return null;
    ref.field = v.field;
  }
  return ref;
}

function parseRect(v: unknown): PreviewRect | null {
  if (!isObj(v)) return null;
  if (!isFiniteNum(v.x) || !isFiniteNum(v.y) || !isFiniteNum(v.width) || !isFiniteNum(v.height))
    return null;
  return { x: v.x, y: v.y, width: v.width, height: v.height };
}

/**
 * Safely validate an untrusted `postMessage` payload and narrow it to a typed
 * `EditorMessage`. Returns `null` for anything that is not a well-formed message
 * of this protocol. Never throws.
 *
 * The caller is still responsible for verifying `event.origin` and
 * `event.source` before trusting the sender; this only guarantees the SHAPE.
 */
export function parseEditorMessage(data: unknown): EditorMessage | null {
  if (!isObj(data) || data.tag !== EDITOR_MESSAGE_TAG) return null;
  if (data.dir !== 'from-preview' && data.dir !== 'from-editor') return null;
  if (!isStr(data.type)) return null;

  if (data.dir === 'from-preview') {
    switch (data.type) {
      case 'ready':
        return { tag: EDITOR_MESSAGE_TAG, dir: 'from-preview', type: 'ready' };
      case 'blur':
        return { tag: EDITOR_MESSAGE_TAG, dir: 'from-preview', type: 'blur' };
      case 'hover':
      case 'select': {
        const node = parseNodeRef(data.node);
        if (!node) return null;
        const rect = data.rect === undefined ? undefined : parseRect(data.rect);
        if (data.rect !== undefined && rect === null) return null;
        return {
          tag: EDITOR_MESSAGE_TAG,
          dir: 'from-preview',
          type: data.type,
          node,
          ...(rect ? { rect } : {}),
        };
      }
      case 'size-change': {
        if (!isFiniteNum(data.width) || !isFiniteNum(data.height)) return null;
        return {
          tag: EDITOR_MESSAGE_TAG,
          dir: 'from-preview',
          type: 'size-change',
          width: data.width,
          height: data.height,
        };
      }
      default:
        return null;
    }
  }

  // data.dir === 'from-editor'
  switch (data.type) {
    case 'clear':
      return { tag: EDITOR_MESSAGE_TAG, dir: 'from-editor', type: 'clear' };
    case 'highlight':
    case 'select': {
      const node = parseNodeRef(data.node);
      if (!node) return null;
      return { tag: EDITOR_MESSAGE_TAG, dir: 'from-editor', type: data.type, node };
    }
    case 'scroll-to': {
      const node = parseNodeRef(data.node);
      if (!node) return null;
      if (
        data.align !== undefined &&
        data.align !== 'start' &&
        data.align !== 'center' &&
        data.align !== 'nearest'
      )
        return null;
      return {
        tag: EDITOR_MESSAGE_TAG,
        dir: 'from-editor',
        type: 'scroll-to',
        node,
        ...(data.align !== undefined ? { align: data.align } : {}),
      };
    }
    case 'set-device': {
      if (!isDevice(data.device)) return null;
      return {
        tag: EDITOR_MESSAGE_TAG,
        dir: 'from-editor',
        type: 'set-device',
        device: data.device,
      };
    }
    default:
      return null;
  }
}

/** Narrowing guard: `true` iff the message originated in the preview iframe. */
export function isFromPreview(m: EditorMessage): m is PreviewToEditorMessage {
  return m.dir === 'from-preview';
}

/** Narrowing guard: `true` iff the message originated in the editor. */
export function isFromEditor(m: EditorMessage): m is EditorToPreviewMessage {
  return m.dir === 'from-editor';
}
