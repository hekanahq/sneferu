export interface CartLine {
  key: string;
  productId: string;
  variantId?: string;
  title: string;
  variantTitle?: string;
  image?: string;
  url?: string;
  unitPrice: number;
  quantity: number;
  /** The least quantity the line may have (a whole number, default 1); decreasing below it removes the line. */
  minQuantity?: number;
  /** The quantity steppers add or take away (a whole number, default 1). */
  quantityStep?: number;
  maxQuantity?: number;
  /** Shopper personalization on this line. Shown only when present; values are plain text (file names, never storage keys). */
  personalization?: {
    fields: { label: string; value: string }[];
    /** Extra charge for the line in minor units; omitted or 0 hides the row. */
    extra?: number;
    /** False hides the Edit button (the product no longer offers personalization). Default true. */
    editable?: boolean;
  };
}

export type CartText =
  | 'add_to_cart'
  | 'added'
  | 'sold_out'
  | 'remove'
  | 'subtotal'
  | 'checkout'
  | 'empty'
  | 'quantity'
  | 'increase'
  | 'decrease'
  | 'add_failed'
  | 'close'
  | 'edit_personalization'
  | 'personalization_extra';

/** What hk-contact-form sends; the same fields and limits as Hekana's store contact endpoint. */
export interface ContactMessage {
  name: string;
  email: string;
  phone?: string;
  orderNumber?: string;
  subject: string;
  message: string;
}

/** A product as the interaction controllers (wishlist page, compare table, search suggestions) show it. */
export interface ProductSummary {
  id: string;
  title: string;
  url: string;
  image?: string | null;
  price: number;
  compareAt?: number | null;
  available: boolean;
  options?: { name: string; values: string[] }[];
  description?: string;
}

export interface QuickViewVariant {
  id: string;
  title: string;
  price: number;
  compareAt?: number | null;
  available: boolean;
  options: string[];
  image?: string | null;
}

/** What `host.quickView` returns: enough to choose a variant and add it to the cart. */
export interface QuickViewProduct extends ProductSummary {
  images: { url: string; alt?: string }[];
  options: { name: string; values: string[] }[];
  variants: QuickViewVariant[];
  hasVariants: boolean;
  minQuantity?: number;
  quantityStep?: number;
  maxQuantity?: number | null;
}

export interface SuggestLink {
  title: string;
  url: string;
}

/** What `host.suggest` returns for predictive search. */
export interface SuggestResult {
  products: ProductSummary[];
  collections: SuggestLink[];
  pages: SuggestLink[];
  queries: string[];
}

/** Server side of the wishlist for a signed-in customer. `load()` resolves `null` for a guest. */
export interface WishlistHost {
  load(): Promise<string[] | null>;
  add(productId: string): Promise<void>;
  remove(productId: string): Promise<void>;
  merge(productIds: string[]): Promise<string[] | null>;
}

export interface CartHost {
  locale: 'ar' | 'en';
  currency: string;
  format(minor: number): string;
  get(): CartLine[];
  add(input: { productId: string; variantId?: string; quantity: number }): Promise<{ ok: boolean; message?: string }>;
  update(key: string, quantity: number): void;
  remove(key: string): void;
  subscribe(fn: (lines: CartLine[]) => void): () => void;
  checkoutUrl: string;
  /** Keeps one store's browser data apart from another store on the same origin. */
  scope?: string;
  products?(ids: string[]): Promise<ProductSummary[]>;
  quickView?(handle: string): Promise<QuickViewProduct | null>;
  suggest?(query: string, signal?: AbortSignal): Promise<SuggestResult | null>;
  wishlist?: WishlistHost;
  /** The HTML of a page of this store (same origin), for in-place filtering. `null` when it cannot be loaded. */
  fetchPage?(url: string, signal?: AbortSignal): Promise<string | null>;
  /** Adds an email to the store's newsletter list. Optional: a host without it makes the signup form report a failure. */
  subscribeEmail?(email: string): Promise<{ ok: boolean; message?: string }>;
  /** Sends a shopper's message to the store (Hekana: POST /storefront/:storeSlug/support/messages). Optional: without it the contact form shows its failure text. */
  sendContactMessage?(message: ContactMessage): Promise<{ ok: boolean; message?: string }>;
  t(key: CartText): string;
  /** Theme JavaScript. When true no theme script is loaded and `window.hekana` is not installed (checkout, safe mode, kill switch). */
  disableThemeScripts?: boolean;
  /** The product on a product page, for `hekana.product`. Never include customer data. */
  product?(): ThemeProduct | null;
  /** Subscribes to the storefront's customer events (the Pixel Manager stream); `hekana.events` re-filters them. */
  subscribeEvents?(fn: (name: string, data: unknown) => void): () => void;
  /** Loads a theme script module. Defaults to a dynamic `import()`; hosts and tests can replace it. */
  loadScript?(url: string): Promise<unknown>;
  /** Renders sections of the current page on the server: ids in, `{id: html}` out (at most 5 ids). */
  renderSections?(ids: string[]): Promise<Record<string, string>>;
  /** Who is signed in, from the browser's own session. Never part of the shared page HTML. */
  customer?(): Promise<{ loggedIn: boolean; firstName?: string } | null>;
}

export interface ThemeVariant {
  id: string;
  title?: string;
  sku?: string;
  /** Minor units. */
  price?: number;
  compareAtPrice?: number;
  available?: boolean;
}

export interface ThemeProduct {
  id: string;
  handle?: string;
  title?: string;
  url?: string;
  /** Minor units. */
  price?: number;
  variants?: ThemeVariant[];
}

export const EVENT_VARIANT_CHANGE = 'hk:variant-change';
/** The photo the current variant/option selection should show; detail { productId, image }. */
export const EVENT_VARIANT_IMAGE = 'hk:variant-image';
export const EVENT_CART_ADDED = 'hk:cart-added';
/** Internal: variant picker tells an add-to-cart form which variant is selected. */
/** Fired (bubbling) on an element whose children were replaced, so controllers inside can start. */
export const EVENT_CONTENT_REPLACED = 'hk:content-replaced';
export const EVENT_WISHLIST_CHANGE = 'hk:wishlist-change';
export const EVENT_COMPARE_CHANGE = 'hk:compare-change';
export const EVENT_VARIANT_APPLY = 'hk:variant-apply';
