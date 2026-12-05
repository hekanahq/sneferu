/**
 * Types for `window.hekana`, the JavaScript API of a Sneferu theme.
 *
 * Add to your theme's tsconfig `"types": ["@hekana/sneferu-controllers/hekana"]`,
 * or write `/// <reference types="@hekana/sneferu-controllers/hekana" />` at the top of a script.
 *
 * The API is versioned with semver in `hekana.version`: a major bump may break scripts,
 * a minor adds, a patch fixes. Everything here is read-only to a script.
 */

export interface HekanaCartLine {
  readonly key: string;
  readonly productId: string;
  readonly variantId?: string;
  readonly title: string;
  readonly variantTitle?: string;
  readonly image?: string;
  readonly url?: string;
  /** Minor units (piastres). */
  readonly unitPrice: number;
  readonly quantity: number;
  readonly minQuantity?: number;
  readonly quantityStep?: number;
  readonly maxQuantity?: number;
}

export interface HekanaAddInput {
  productId: string;
  variantId?: string;
  /** Whole number, 1 to 9999. Defaults to 1. */
  quantity?: number;
}

export interface HekanaAddResult { ok: boolean; message?: string }

export interface HekanaCartAdded { productId: string; variantId?: string; quantity: number }

export interface HekanaCart {
  /** A frozen snapshot of the cart lines. */
  get(): readonly HekanaCartLine[];
  /** Item count and subtotal of the cart as it is now (minor units), for refreshing a header count or drawer. */
  summary(): HekanaCartSummary;
  add(input: HekanaAddInput): Promise<HekanaAddResult>;
  /** A quantity of 0 removes the line. */
  update(key: string, quantity: number): void;
  remove(key: string): void;
  /** `change` fires with the new lines after every cart change; `added` after a successful add to cart. Returns an unsubscribe function. */
  on(type: 'change', fn: (lines: readonly HekanaCartLine[]) => void): () => void;
  on(type: 'added', fn: (added: HekanaCartAdded | null) => void): () => void;
  off(type: 'change', fn: (lines: readonly HekanaCartLine[]) => void): void;
  off(type: 'added', fn: (added: HekanaCartAdded | null) => void): void;
}

export interface HekanaVariant {
  readonly id: string;
  readonly title?: string;
  readonly sku?: string;
  /** Minor units. */
  readonly price?: number;
  readonly compareAtPrice?: number;
  readonly available?: boolean;
}

export interface HekanaProductData {
  readonly id: string;
  readonly handle?: string;
  readonly title?: string;
  readonly url?: string;
  /** Minor units. */
  readonly price?: number;
  readonly variants?: readonly HekanaVariant[];
}

export interface HekanaProduct {
  /** The product of a product page, or null on any other page. */
  get(): HekanaProductData | null;
  /** The variant the customer has chosen, or null before a choice or off product pages. */
  getVariant(): HekanaVariant | null;
  on(type: 'variantchange', fn: (variant: HekanaVariant | null) => void): () => void;
  off(type: 'variantchange', fn: (variant: HekanaVariant | null) => void): void;
}

export type HekanaEventName =
  | 'page_viewed' | 'product_viewed' | 'collection_viewed' | 'search_submitted'
  | 'cart_viewed' | 'product_added_to_cart' | 'checkout_started' | 'purchase';

export interface HekanaEvent {
  readonly name: HekanaEventName;
  /** Only non-personal fields: ids, names, prices, counts. Never a name, email, phone, address or IP. */
  readonly data: Readonly<Record<string, string | number | string[]>>;
  /** Milliseconds since the epoch. */
  readonly at: number;
}

export interface HekanaEvents {
  readonly names: readonly HekanaEventName[];
  /** Read-only. Pass an event name, or a list, to receive only those. Returns an unsubscribe function. */
  subscribe(fn: (event: HekanaEvent) => void, filter?: HekanaEventName | HekanaEventName[]): () => void;
}

export interface HekanaCartSummary {
  readonly itemCount: number;
  readonly lineCount: number;
  /** Minor units (piastres). */
  readonly subtotal: number;
  readonly currency: string;
  readonly formattedSubtotal: string;
}

export interface HekanaSections {
  /** The most sections one call may ask for (5). */
  readonly max: number;
  /**
   * The server-rendered HTML of sections of the current page, `{ [id]: html }`. Ids are the `data-hk-section` ids;
   * an unknown id is left out of the result. Rejects with a RangeError past 5 ids. Never available on checkout,
   * payment or account pages, where theme scripts do not run.
   */
  render(ids: string[]): Promise<Readonly<Record<string, string>>>;
}

export type HekanaSectionEventName = 'section:load' | 'section:unload' | 'section:select' | 'section:deselect' | 'block:select' | 'block:deselect';

export interface HekanaSectionDetail {
  /** For a block event, the id of the section the block is in. */
  readonly sectionId?: string;
  /** The section's id in the page (the editor's section id). */
  readonly id: string;
  readonly el: HTMLElement | null;
}

export interface Hekana {
  /** Semver of this API, such as "1.0.0". */
  readonly version: string;
  readonly locale: 'ar' | 'en';
  readonly direction: 'rtl' | 'ltr';
  /** ISO 4217 code of the store currency, such as "EGP". */
  readonly currency: string;
  /** Formats an amount in minor units the way the store shows prices. */
  formatMoney(minor: number): string;
  readonly cart: HekanaCart;
  readonly sections: HekanaSections;
  readonly product: HekanaProduct;
  readonly events: HekanaEvents;
  /** Fires when the editor adds, replaces or removes a section, so a script can re-init it or clean up. Returns an unsubscribe function. */
  /**
   * `section:load` and `section:unload` fire on the store. `section:select`, `section:deselect`,
   * `block:select` and `block:deselect` fire only inside the theme editor's preview, when the
   * merchant selects or leaves a section or block (for a block, `id` is the block and `sectionId` its section).
   */
  on(type: HekanaSectionEventName, fn: (detail: HekanaSectionDetail) => void): () => void;
  off(type: HekanaSectionEventName, fn: (detail: HekanaSectionDetail) => void): void;
}

declare global {
  interface Window {
    readonly hekana: Hekana;
  }
  const hekana: Hekana;
}
