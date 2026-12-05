import { addToCart } from './add-to-cart';
import { cartCount } from './cart-count';
import { cartDrawer } from './cart-drawer';
import { cartItems } from './cart-items';
import { cartSummary } from './cart-summary';
import { all, type Ctl } from './dom';
import { gallery } from './gallery';
import { inlineCheckout } from './inline-checkout';
import { appBlock } from './app-block';
import { newsletter } from './newsletter';
import { menuDrawer } from './menu-drawer';
import { contact } from './contact';
import type { CartHost } from './host';
import { variantPicker } from './variant-picker';
import { combinedListing } from './combined-listing';
import { countdown } from './countdown';
import { carousel } from './carousel';
import { themeScript } from './theme-script';
export { installEditorHooks, EDITOR_EVENTS, EVENT_SECTION_SELECT, EVENT_SECTION_DESELECT, EVENT_BLOCK_SELECT, EVENT_BLOCK_DESELECT } from './editor-hooks';

export { HEKANA_API_VERSION, HEKANA_EVENTS, EVENT_SECTION_LOAD, EVENT_SECTION_UNLOAD, EVENT_SCRIPT_ERROR, installThemeApi, notifySectionLoad, notifySectionUnload, publicEventData, type HekanaEvent, type HekanaEventName } from './theme-api';
import { tabs } from './tabs';
import { accordion } from './accordion';
import { modalDialog } from './modal-dialog';
import { stickyAtc } from './sticky-atc';
import { quickView } from './quick-view';
import { wishlist, wishlistPage } from './wishlist';
import { compare, compareTable } from './compare';
import { predictiveSearch } from './predictive-search';

export type { CartHost, CartLine, CartText, ContactMessage, ThemeProduct, ThemeVariant, ProductSummary, QuickViewProduct, QuickViewVariant, SuggestLink, SuggestResult, WishlistHost } from './host';
export { EVENT_CART_ADDED, EVENT_VARIANT_CHANGE, EVENT_WISHLIST_CHANGE, EVENT_COMPARE_CHANGE } from './host';
export { normalizeSearch, matchRanges } from './search-normalize';
export { MSG_CHECKOUT_HEIGHT, MSG_CHECKOUT_LINE, MSG_CHECKOUT_READY } from './inline-checkout';
export { MSG_APP_BLOCK_HEIGHT, MSG_APP_BLOCK_UNAVAILABLE } from './app-block';

const controllers: Array<[string, Ctl]> = [
  ['variant-picker', variantPicker],
  ['combined-listing', combinedListing],
  ['add-to-cart', addToCart],
  ['cart-count', cartCount],
  ['cart-items', cartItems],
  ['cart-summary', cartSummary],
  ['cart-drawer', cartDrawer],
  ['gallery', gallery],
  ['inline-checkout', inlineCheckout],
  ['app-block', appBlock],
  ['newsletter', newsletter],
  ['countdown', countdown],
  ['carousel', carousel],
  ['menu-drawer', menuDrawer],
  ['contact', contact],
  ['theme-script', themeScript],
  ['tabs', tabs],
  ['accordion', accordion],
  ['modal', modalDialog],
  ['sticky-atc', stickyAtc],
  ['quick-view', quickView],
  ['wishlist', wishlist],
  ['wishlist-page', wishlistPage],
  ['compare', compare],
  ['compare-table', compareTable],
  ['predictive-search', predictiveSearch],
];

const started = new WeakMap<object, () => void>();

export function startControllers(root: ParentNode, host: CartHost): () => void {
  const existing = started.get(root);
  if (existing) return existing;
  const downs: Array<() => void> = [];
  for (const [name, init] of controllers) {
    for (const el of all(root, `[data-hk-controller="${name}"]`)) {
      try {
        const d = init(el, host, root);
        if (d) downs.push(d);
      } catch {
        /* one broken element never stops the others */
      }
    }
  }
  const teardown = () => {
    started.delete(root);
    for (const d of downs.splice(0)) {
      try {
        d();
      } catch {
        /* ignore */
      }
    }
  };
  started.set(root, teardown);
  return teardown;
}
