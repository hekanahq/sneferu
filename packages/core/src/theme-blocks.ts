/** In `blocks.allowed`: any block of the theme, except private ones (schema `"private": true`). */
export const ANY_THEME_BLOCK = '@theme';
/** How many static blocks a section or block can declare. */
export const MAX_STATIC_BLOCKS = 8;
export const STATIC_BLOCK_ID = /^[a-z][a-z0-9_-]{0,31}$/;

export interface StaticBlockDecl { id: string; type: string }

/**
 * Whether a section or block whose `blocks.allowed` is `allowed` may hold a block of `type`.
 * `@theme` takes every block except a private one, which a schema can only list by name.
 */
export function blockAllowed(allowed: readonly string[] | undefined, type: string, isPrivate = false): boolean {
  if (!Array.isArray(allowed)) return false;
  return allowed.includes(type) || (allowed.includes(ANY_THEME_BLOCK) && !isPrivate);
}

/** The block types a schema can hold, given the theme's blocks: for the editor's "add block" list. */
export function allowedBlockTypes(allowed: readonly string[] | undefined, themeBlocks: ReadonlyArray<{ type: string; private?: boolean }>): string[] {
  return themeBlocks.filter((b) => blockAllowed(allowed, b.type, b.private === true)).map((b) => b.type);
}
