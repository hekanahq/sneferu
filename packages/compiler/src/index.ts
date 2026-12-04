export { compileTheme, withDefaults, snippetCycles, hash64, placedGroups, type Artifact, type CompileOptions, type SectionSchema, type TemplateSectionEntry, type ThemeFile } from './compile';
export { DEFAULT_PAGE_TYPES, collectLocaleKeys, collectTags } from './defaults';
export { validateManifest, satisfies, type Manifest } from './manifest';
export { validateCheckout, checkReservedSettings } from './checkout';
export { parseTemplate } from './parser';
export { parseExpr } from './expr';
// Format-preserving CST (byte offsets on every node) — the substrate for source editing.
export { parse, keywordOf, SneferuSyntaxError } from './cst';
export type { Node, Root, Attr } from './cst';
export { validateTemplate, propOf } from './validate';
export { lower } from './lower';
export { VOID_ELEMENTS } from './ast';
export { normalizeWhitespace, innerContext, isBlockLevel, freeBeside, isWsOnly, WS_CHARS, type WsContext, type WsNeighbor } from './whitespace';
export { parseFor, splitForHead, type ForHead } from './expr';
export { splitArgs, splitWhen, DIRECTIVES } from './parser';
export { IMAGE_ASSET } from './files';
export { validateFixtures, formatFixtureProblem, FIXTURE_LOCALES, FIXTURE_KINDS, type Fixtures, type FixtureSet, type FixtureProduct, type FixtureVariant, type FixtureCollection, type FixtureMenu, type FixtureMenuItem, type FixturePage, type FixtureStore, type FixtureImage, type FixtureProblem, type FixtureLocale, type FixtureKind } from './fixtures';
export { validateThemeScripts, scriptImports, type ThemeScriptsSummary, type GzipSize } from './scripts';
