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
import { customer } from './customer';

export { HEKANA_API_VERSION, HEKANA_EVENTS, EVENT_SECTION_LOAD, EVENT_SECTION_UNLOAD, EVENT_SCRIPT_ERROR, installThemeApi, notifySectionLoad, notifySectionUnload, publicEventData, type HekanaEvent, type HekanaEventName } from './theme-api';
import { tabs } from './tabs';
import { accordion } from './accordion';
import { modalDialog } from './modal-dialog';
import { stickyAtc } from './sticky-atc';
import { quickView } from './quick-view';
import { wishlist, wishlistPage } from './wishlist';
import { compare, compareTable } from './compare';
import { predictiveSearch } from './predictive-search';
import { filters } from './filters';
import { EVENT_CONTENT_REPLACED } from './host';

export type { CartHost, CartLine, CartText, ContactMessage, ThemeProduct, ThemeVariant, ProductSummary, QuickViewProduct, QuickViewVariant, SuggestLink, SuggestResult, WishlistHost } from './host';
export { EVENT_CART_ADDED, EVENT_VARIANT_CHANGE, EVENT_VARIANT_IMAGE, EVENT_WISHLIST_CHANGE, EVENT_COMPARE_CHANGE, EVENT_CONTENT_REPLACED } from './host';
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
  ['customer', customer],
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
  ['filters', filters],
];

const started = new WeakMap<object, () => void>();

export function startControllers(root: ParentNode, host: CartHost): () => void {
  const existing = started.get(root);
  if (existing) return existing;
  const live = new Map<Element, () => void>();
  const boot = (scope: ParentNode) => {
    for (const [name, init] of controllers) {
      const sel = `[data-hk-controller="${name}"]`;
      const found = all(scope, sel);
      if ((scope as Element).matches?.(sel)) found.unshift(scope as HTMLElement);
      for (const el of found) {
        if (live.has(el)) continue;
        live.set(el, () => {});
        try {
          const d = init(el, host, root);
          if (d) live.set(el, d);
        } catch {
          /* one broken element never stops the others */
        }
      }
    }
  };
  const down = (d: () => void) => {
    try {
      d();
    } catch {
      /* ignore */
    }
  };
  boot(root);
  // content swapped in place (filters): stop what left the page, start what arrived
  const onReplaced = (e: Event) => {
    for (const [el, d] of Array.from(live)) {
      if (!el.isConnected) {
        live.delete(el);
        down(d);
      }
    }
    if (e.target && typeof (e.target as Element).querySelectorAll === 'function') boot(e.target as Element);
  };
  const bus = root as unknown as EventTarget;
  bus.addEventListener?.(EVENT_CONTENT_REPLACED, onReplaced);
  const teardown = () => {
    started.delete(root);
    bus.removeEventListener?.(EVENT_CONTENT_REPLACED, onReplaced);
    for (const d of Array.from(live.values())) down(d);
    live.clear();
  };
  started.set(root, teardown);
  return teardown;
}
