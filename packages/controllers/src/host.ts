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
  | 'close';

/** What hk-contact-form sends; the same fields and limits as Hekana's store contact endpoint. */
export interface ContactMessage {
  name: string;
  email: string;
  phone?: string;
  orderNumber?: string;
  subject: string;
  message: string;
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
  /** Adds an email to the store's newsletter list. Optional: a host without it makes the signup form report a failure. */
  subscribeEmail?(email: string): Promise<{ ok: boolean; message?: string }>;
  /** Sends a shopper's message to the store (Hekana: POST /storefront/:storeSlug/support/messages). Optional: without it the contact form shows its failure text. */
  sendContactMessage?(message: ContactMessage): Promise<{ ok: boolean; message?: string }>;
  t(key: CartText): string;
}

export const EVENT_VARIANT_CHANGE = 'hk:variant-change';
export const EVENT_CART_ADDED = 'hk:cart-added';
/** Internal: variant picker tells an add-to-cart form which variant is selected. */
export const EVENT_VARIANT_APPLY = 'hk:variant-apply';
