import type { FilterName } from './version';

/**
 * The reference for every filter: one entry per name in FILTERS (the type
 * makes a missing entry a compile error). docs/reference/filters.mdx and
 * filters.json are generated from this table (`pnpm docs:filters`), the VS Code
 * completion and hover read filters.json, and a test renders every example.
 */
export type FilterGroup = 'Strings' | 'Arrays' | 'Math' | 'Money' | 'Dates' | 'General';

export interface FilterDoc {
  group: FilterGroup;
  /** What the filter reads. */
  input: string;
  /** The arguments, `none` when there are none. */
  args: string;
  doc: string;
  /** `[expression, result]`; the test renders the expression with FILTER_EXAMPLE_SCOPE and compares. */
  examples: [expr: string, out: string][];
}

/** The data the examples run against (English, EGP, a store in UTC). Arrays and objects print as JSON. */
export const FILTER_EXAMPLE_SCOPE = {
  products: [
    { title: 'Mug', price: 15000, vendor: 'Acme', available: true, tags: ['gift', 'sale'] },
    { title: 'Bag', price: 45000, vendor: 'Zed', available: false, tags: ['new'] },
    { title: 'Cap', price: 30000, vendor: 'Acme', available: true, tags: [] },
  ],
  price: 45000,
  compare_at: 60000,
  title: '  Fresh Roasted Coffee  ',
  poem: 'a\nb',
} as const;

/** Limits every filter honours so a page's render budget holds. */
export const FILTER_CAPS = { string: 10_240, array: 250, parts: 250 } as const;

const d = (group: FilterGroup, input: string, args: string, doc: string, ...examples: [string, string][]): FilterDoc => ({ group, input, args, doc, examples });

export const FILTER_REFERENCE: Record<FilterName, FilterDoc> = {
  // ---- general -------------------------------------------------------------------------
  t: d('General', 'translation key', 'optional named arguments: count: n and your own names', 'Looks the key up in `locales/<locale>.json` (nested keys are written with dots), falling back to the default locale, then the key itself. `count: n` picks the plural form for n in the page language (zero, one, two, few, many or other), and every other name fills `{{ name }}` in the text. Arguments are plain values, escaped on output and never read as template code.', ["'nothing.here' | t", 'nothing.here'], ["'nothing.here' | t: count: 2", 'nothing.here']),
  img: d('General', 'image reference', 'optional width', 'A URL for the image, sized to the nearest width the host offers.'),
  escape: d('General', 'any', 'none', 'Converts to a string. Output is escaped anyway.', ["'a & b' | escape", 'a & b']),
  default: d('General', 'any', 'fallback', 'The fallback when the input is nil, an empty string or an empty array.', ["nil | default: 'n/a'", 'n/a'], ["'x' | default: 'n/a'", 'x']),
  size: d('General', 'array or string', 'none', 'The number of items or characters.', ["'abc' | size", '3'], ["products | size", '3']),
  first: d('General', 'array', 'none', 'The first item.', ["products | map: 'title' | first", 'Mug']),
  last: d('General', 'array', 'none', 'The last item.', ["products | map: 'title' | last", 'Cap']),
  join: d('General', 'array', 'separator (default `, `)', 'Joins the items into one string.', ["products | map: 'title' | join: ' / '", 'Mug / Bag / Cap']),
  json_attr: d('General', 'any', 'none', 'JSON for a `data-*` attribute.', ["'a' | json_attr", '"a"']),
  tag_values: d('General', 'array of tags', 'the prefix', 'The values of tags written `prefix:value`. Prefix match ignores case; values are trimmed, empty and repeated ones dropped, at most 20. A value may carry its Arabic after a bar (`top:Lemon|ليمون`).'),

  // ---- strings -------------------------------------------------------------------------
  upcase: d('Strings', 'string', 'none', 'Upper case.', ["'abc' | upcase", 'ABC']),
  downcase: d('Strings', 'string', 'none', 'Lower case.', ["'ABC' | downcase", 'abc']),
  capitalize: d('Strings', 'string', 'none', 'The first letter in upper case, the rest in lower case.', ["'mIXed CASE' | capitalize", 'Mixed case']),
  truncate: d('Strings', 'string', 'max length (default 50)', 'Cuts to the length, ending with an ellipsis.', ["'abcdefgh' | truncate: 4", 'abc…']),
  truncatewords: d('Strings', 'string', 'word count (default 15)', 'Keeps the first words and ends with an ellipsis when it cut anything.', ["'one two three four' | truncatewords: 2", 'one two…']),
  append: d('Strings', 'string', 'text', 'Adds text to the end.', ["'sale' | append: '!'", 'sale!']),
  prepend: d('Strings', 'string', 'text', 'Adds text to the start.', ["'sale' | prepend: 'big '", 'big sale']),
  replace: d('Strings', 'string', 'search, replacement', 'Replaces every occurrence. An empty search changes nothing.', ["'a-b-c' | replace: '-', '+'", 'a+b+c']),
  replace_first: d('Strings', 'string', 'search, replacement', 'Replaces the first occurrence.', ["'a-b-c' | replace_first: '-', '+'", 'a+b-c']),
  remove: d('Strings', 'string', 'text', 'Removes every occurrence.', ["'a-b-c' | remove: '-'", 'abc']),
  remove_first: d('Strings', 'string', 'text', 'Removes the first occurrence.', ["'a-b-c' | remove_first: '-'", 'ab-c']),
  split: d('Strings', 'string', 'separator', `Splits into an array of at most ${FILTER_CAPS.parts} parts. An empty separator gives characters; a non-string gives an empty array.`, ["'a,b,c' | split: ',' | size", '3'], ["'a,b,c' | split: ',' | last", 'c']),
  strip: d('Strings', 'string', 'none', 'Removes whitespace at both ends.', ['title | strip', 'Fresh Roasted Coffee']),
  lstrip: d('Strings', 'string', 'none', 'Removes whitespace at the start.', ["'  a ' | lstrip | size", '2']),
  rstrip: d('Strings', 'string', 'none', 'Removes whitespace at the end.', ["'  a ' | rstrip | size", '3']),
  strip_html: d('Strings', 'string', 'none', 'Removes tags, comments and the contents of `script` and `style`. The result is plain text and is escaped when printed.', ["'<p>Hello <b>you</b></p>' | strip_html", 'Hello you']),
  strip_newlines: d('Strings', 'string', 'none', 'Removes line breaks.', ['poem | strip_newlines', 'ab']),
  newline_to_br: d('Strings', 'string', 'none', 'Puts `<br>` before each line break. `{{ }}` output is escaped, so the tags show as text; pass the result to an `hk-rich-text` `html` prop to render them (it is sanitised there).', ['poem | newline_to_br', 'a<br>\nb']),
  url_encode: d('Strings', 'string', 'none', 'Percent-encodes for use in a URL; a space becomes `+`.', ["'a b&c' | url_encode", 'a+b%26c']),
  handleize: d('Strings', 'string', 'none', 'Lower case words joined by dashes, for ids and URLs. Arabic letters are kept and diacritics dropped.', ["'Summer  Sale 2026!' | handleize", 'summer-sale-2026']),
  slice: d('Strings', 'string or array', 'start, length (default 1)', 'A part of a string or an array. A negative start counts from the end.', ["'hello' | slice: 1, 3", 'ell'], ["'hello' | slice: -2, 2", 'lo'], ["products | slice: 1, 2 | map: 'title' | join: ','", 'Bag,Cap']),
  pluralize: d('Strings', 'number', 'singular, plural', 'The singular when the number is 1, the plural otherwise. For Arabic and other languages with several plural forms use `t` with `count`.', ["1 | pluralize: 'item', 'items'", 'item'], ["3 | pluralize: 'item', 'items'", 'items']),

  // ---- arrays --------------------------------------------------------------------------
  map: d('Arrays', 'array', 'property (a dotted path works)', 'The property of each item. Only own properties are read; a missing one gives nil.', ["products | map: 'title' | join: ', '", 'Mug, Bag, Cap']),
  where: d('Arrays', 'array', 'property, optional value', 'The items whose property is truthy, or equals the value (`==` rules).', ["products | where: 'available' | map: 'title' | join: ', '", 'Mug, Cap'], ["products | where: 'vendor', 'Acme' | size", '2']),
  sort: d('Arrays', 'array', 'optional property', 'Sorts, numbers numerically and text by code point; items without the property go last. The sort is stable.', ["products | sort: 'price' | map: 'title' | join: ', '", 'Mug, Cap, Bag']),
  sort_natural: d('Arrays', 'array', 'optional property', 'Sorts ignoring case, with numbers compared by value (`item2` before `item10`), in the page language.', ["'b,A,c' | split: ',' | sort_natural | join: ','", 'A,b,c']),
  uniq: d('Arrays', 'array', 'optional property', 'Drops repeated items (or items repeating the property).', ["products | uniq: 'vendor' | map: 'title' | join: ', '", 'Mug, Bag']),
  reverse: d('Arrays', 'array', 'none', 'Reverses the order.', ["'a,b,c' | split: ',' | reverse | join: ''", 'cba']),
  concat: d('Arrays', 'array', 'another array', `Joins two arrays (at most ${FILTER_CAPS.array} items).`, ["'a,b' | split: ',' | concat: ('c' | split: ',') | join: ''", 'abc']),
  compact: d('Arrays', 'array', 'optional property', 'Drops nil items (or items whose property is nil).', ["products | map: 'missing' | compact | size", '0']),
  sum: d('Arrays', 'array', 'optional property', 'Adds the numbers (or the property of each item). Values that are not numbers are skipped.', ["products | sum: 'price'", '90000']),

  // ---- math ----------------------------------------------------------------------------
  plus: d('Math', 'number', 'number', 'Adds.', ['price | plus: 5000', '50000']),
  minus: d('Math', 'number', 'number', 'Subtracts.', ['compare_at | minus: price', '15000']),
  times: d('Math', 'number', 'number', 'Multiplies.', ['2 | times: 2.5', '5']),
  divided_by: d('Math', 'number', 'number', 'Divides. Division is always decimal (`7 | divided_by: 2` is `3.5`; add `| floor` for whole-number division). Dividing by 0 gives an empty string.', ['7 | divided_by: 2', '3.5'], ['7 | divided_by: 0', '']),
  modulo: d('Math', 'number', 'number', 'The remainder, taking the sign of the divisor (`-7 | modulo: 3` is `2`).', ['7 | modulo: 3', '1'], ['-7 | modulo: 3', '2']),
  round: d('Math', 'number', 'decimal places (0 to 10, default 0)', 'Rounds half away from zero.', ['2.5 | round', '3'], ['3.14159 | round: 2', '3.14'], ['compare_at | minus: price | times: 100 | divided_by: compare_at | round', '25']),
  ceil: d('Math', 'number', 'none', 'Rounds up.', ['1.2 | ceil', '2']),
  floor: d('Math', 'number', 'none', 'Rounds down.', ['1.8 | floor', '1']),
  abs: d('Math', 'number', 'none', 'The absolute value.', ['-5 | abs', '5']),
  at_least: d('Math', 'number', 'number', 'The larger of the two.', ['3 | at_least: 5', '5']),
  at_most: d('Math', 'number', 'number', 'The smaller of the two.', ['10 | at_most: 5', '5']),

  // ---- money ---------------------------------------------------------------------------
  money: d('Money', 'price in minor units (piastres, cents)', "optional format `'decimal'` or `'whole'` (default: theme.json `money.format`, else `'decimal'`), optional unit `'minor'` or `'major'`", 'The price with the store currency, formatted for the page language: `EGP 1,290.00` in English, `1,290.00 ج.م` in Arabic. `whole` drops the decimals when they are `.00`.', ['129000 | money', 'EGP 1,290.00'], ["129000 | money: 'whole'", 'EGP 1,290'], ["1290 | money: 'decimal', 'major'", 'EGP 1,290.00']),
  money_without_currency: d('Money', 'price in minor units', 'same as `money`', 'Only the number, no currency.', ['129000 | money_without_currency', '1,290.00']),
  money_with_currency: d('Money', 'price in minor units', 'same as `money`', 'The number followed by the ISO currency code, the same in every language.', ['129000 | money_with_currency', '1,290.00 EGP']),
  money_without_trailing_zeros: d('Money', 'price in minor units', 'optional unit `\'minor\'` or `\'major\'`', 'Like `money`, with the decimals dropped when they are `.00` (and kept otherwise).', ['129000 | money_without_trailing_zeros', 'EGP 1,290'], ['129050 | money_without_trailing_zeros', 'EGP 1,290.50']),

  // ---- dates ---------------------------------------------------------------------------
  date: d('Dates', "ISO date or date-time string, epoch seconds or milliseconds, or `'now'`", "optional strftime format; without one, the long date for the page language", "Formats a date in the store's time zone (`store.timezone`, default UTC). Month and day names follow the page language (Arabic names with Western digits). Formats: `%Y %y %C %m %d %e %j %H %I %l %M %S %L %p %P %A %a %B %b %h %u %w %Z %z %s %F %T %D %R %%`; `%-d` drops the padding and `%^B` upper-cases. An unknown `%x` is printed as written. `'now'` and `'today'` read the clock (set `ctx.now` to pin it).", ["'2026-10-10' | date", '10 October 2026'], ["'2026-10-10' | date: '%d/%m/%Y'", '10/10/2026'], ["'2026-10-04T15:30:00Z' | date: '%A %-d %B %Y, %I:%M %p'", 'Sunday 4 October 2026, 03:30 PM']),
};
