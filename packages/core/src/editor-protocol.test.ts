import { describe, it, expect } from 'vitest';
import {
  EDITOR_MESSAGE_TAG,
  parseEditorMessage,
  isFromPreview,
  isFromEditor,
  type EditorMessage,
} from './editor-protocol';

const tag = EDITOR_MESSAGE_TAG;

describe('parseEditorMessage — rejects junk', () => {
  it('rejects non-objects and foreign messages', () => {
    expect(parseEditorMessage(null)).toBeNull();
    expect(parseEditorMessage(undefined)).toBeNull();
    expect(parseEditorMessage('hover')).toBeNull();
    expect(parseEditorMessage(42)).toBeNull();
    expect(parseEditorMessage([])).toBeNull();
    expect(parseEditorMessage({ type: 'hover' })).toBeNull(); // no tag
    expect(parseEditorMessage({ tag: 'other', dir: 'from-preview', type: 'ready' })).toBeNull();
    expect(parseEditorMessage({ tag, dir: 'sideways', type: 'ready' })).toBeNull();
    expect(parseEditorMessage({ tag, dir: 'from-preview', type: 42 })).toBeNull();
    expect(parseEditorMessage({ tag, dir: 'from-preview', type: 'nope' })).toBeNull();
  });
});

describe('parseEditorMessage — preview → editor', () => {
  it('accepts ready / blur', () => {
    expect(parseEditorMessage({ tag, dir: 'from-preview', type: 'ready' })).toEqual({
      tag, dir: 'from-preview', type: 'ready',
    });
    expect(parseEditorMessage({ tag, dir: 'from-preview', type: 'blur' })).toEqual({
      tag, dir: 'from-preview', type: 'blur',
    });
  });

  it('accepts hover with a node and strips unknown keys', () => {
    const m = parseEditorMessage({
      tag, dir: 'from-preview', type: 'hover',
      node: { section: 's1', block: 'b2', field: 'heading', junk: 1 },
      evil: 'x',
    });
    expect(m).toEqual({
      tag, dir: 'from-preview', type: 'hover',
      node: { section: 's1', block: 'b2', field: 'heading' },
    });
  });

  it('accepts hover/select with an optional rect', () => {
    const m = parseEditorMessage({
      tag, dir: 'from-preview', type: 'select',
      node: { section: 's1' },
      rect: { x: 1, y: 2, width: 3, height: 4, junk: 9 },
    });
    expect(m).toEqual({
      tag, dir: 'from-preview', type: 'select',
      node: { section: 's1' }, rect: { x: 1, y: 2, width: 3, height: 4 },
    });
  });

  it('rejects hover without a valid node', () => {
    expect(parseEditorMessage({ tag, dir: 'from-preview', type: 'hover' })).toBeNull();
    expect(parseEditorMessage({ tag, dir: 'from-preview', type: 'hover', node: {} })).toBeNull();
    expect(parseEditorMessage({ tag, dir: 'from-preview', type: 'hover', node: { section: '' } })).toBeNull();
    expect(parseEditorMessage({ tag, dir: 'from-preview', type: 'hover', node: { section: 's', block: '' } })).toBeNull();
  });

  it('rejects a malformed rect but keeps strict shape', () => {
    expect(parseEditorMessage({
      tag, dir: 'from-preview', type: 'hover',
      node: { section: 's' }, rect: { x: 1, y: 2, width: 3 },
    })).toBeNull();
    expect(parseEditorMessage({
      tag, dir: 'from-preview', type: 'hover',
      node: { section: 's' }, rect: { x: 'a', y: 2, width: 3, height: 4 },
    })).toBeNull();
    expect(parseEditorMessage({
      tag, dir: 'from-preview', type: 'hover',
      node: { section: 's' }, rect: { x: Infinity, y: 2, width: 3, height: 4 },
    })).toBeNull();
  });

  it('accepts size-change with finite numbers only', () => {
    expect(parseEditorMessage({ tag, dir: 'from-preview', type: 'size-change', width: 800, height: 600 })).toEqual({
      tag, dir: 'from-preview', type: 'size-change', width: 800, height: 600,
    });
    expect(parseEditorMessage({ tag, dir: 'from-preview', type: 'size-change', width: 800 })).toBeNull();
    expect(parseEditorMessage({ tag, dir: 'from-preview', type: 'size-change', width: NaN, height: 1 })).toBeNull();
  });
});

describe('parseEditorMessage — editor → preview', () => {
  it('accepts clear', () => {
    expect(parseEditorMessage({ tag, dir: 'from-editor', type: 'clear' })).toEqual({
      tag, dir: 'from-editor', type: 'clear',
    });
  });

  it('accepts highlight / select with a node', () => {
    expect(parseEditorMessage({ tag, dir: 'from-editor', type: 'highlight', node: { section: 's1' } })).toEqual({
      tag, dir: 'from-editor', type: 'highlight', node: { section: 's1' },
    });
    expect(parseEditorMessage({ tag, dir: 'from-editor', type: 'select', node: { section: 's1', field: 'x' } })).toEqual({
      tag, dir: 'from-editor', type: 'select', node: { section: 's1', field: 'x' },
    });
    expect(parseEditorMessage({ tag, dir: 'from-editor', type: 'highlight' })).toBeNull();
  });

  it('accepts scroll-to with an optional align', () => {
    expect(parseEditorMessage({ tag, dir: 'from-editor', type: 'scroll-to', node: { section: 's1' } })).toEqual({
      tag, dir: 'from-editor', type: 'scroll-to', node: { section: 's1' },
    });
    expect(parseEditorMessage({ tag, dir: 'from-editor', type: 'scroll-to', node: { section: 's1' }, align: 'center' })).toEqual({
      tag, dir: 'from-editor', type: 'scroll-to', node: { section: 's1' }, align: 'center',
    });
    expect(parseEditorMessage({ tag, dir: 'from-editor', type: 'scroll-to', node: { section: 's1' }, align: 'diagonal' })).toBeNull();
  });

  it('accepts set-device for known devices only', () => {
    expect(parseEditorMessage({ tag, dir: 'from-editor', type: 'set-device', device: 'mobile' })).toEqual({
      tag, dir: 'from-editor', type: 'set-device', device: 'mobile',
    });
    expect(parseEditorMessage({ tag, dir: 'from-editor', type: 'set-device', device: 'watch' })).toBeNull();
    expect(parseEditorMessage({ tag, dir: 'from-editor', type: 'set-device' })).toBeNull();
  });
});

describe('direction guards', () => {
  it('narrow by direction', () => {
    const p = parseEditorMessage({ tag, dir: 'from-preview', type: 'ready' }) as EditorMessage;
    const e = parseEditorMessage({ tag, dir: 'from-editor', type: 'clear' }) as EditorMessage;
    expect(isFromPreview(p)).toBe(true);
    expect(isFromEditor(p)).toBe(false);
    expect(isFromEditor(e)).toBe(true);
    expect(isFromPreview(e)).toBe(false);
  });
});
