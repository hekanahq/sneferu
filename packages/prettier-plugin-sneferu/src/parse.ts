// The format-preserving CST parser moved into @hekana/sneferu-compiler: parsing belongs with
// the compiler, and @hekana/sneferu-edit needs the CST without depending on this formatter.
// Re-exported here so the plugin's own modules — and anyone importing `parse` from this
// package — keep working unchanged.
export { parse, keywordOf, SneferuSyntaxError } from '@hekana/sneferu-compiler';
export type { Node, Root, Attr } from '@hekana/sneferu-compiler';
