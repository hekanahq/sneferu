import { TagRegistry } from '@hekana/sneferu-core';
import { hkCell, hkCluster, hkColumns, hkContainer, hkGrid, hkSection, hkStack } from './layout';
import { hkBadge, hkButton, hkCard, hkHeading, hkImage, hkRichText, hkText } from './content';
import { hkPrice, hkProductCard, hkProductGrid, formatMoney } from './commerce';
import { hkIcon } from './icon';
import { hkSearchForm } from './search';
import { hkProductGallery } from './gallery';
import { hkPagination, hkLocaleSwitch } from './pagination';
import { hkCombinedListing } from './combined-listing';
import { hkVariantPicker, hkAddToCart, hkCartCount, hkCartItems, hkCartSummary, hkCartDrawer } from './cart';
import { hkSectionGroup } from './group';
import { hkInlineCheckout } from './inline-checkout';
import { hkAppBlock, hkAppBlockPreview } from './app-block';
import { hkCustomHtml } from './custom-html';
import { hkAnnouncement } from './announcement';
import { hkNewsletterForm } from './newsletter';
import { hkContactForm } from './contact';
import { hkVideo, hkMap } from './media';
import { hkIllustration } from './illustration';
import { hkCountdown } from './countdown';
import { hkScript } from './script';
import { hkPaymentIcons } from './payment-icons';
import { hkCustomer, hkCustomerName } from './customer';
import { hkCarousel } from './carousel';
import { hkMenuDrawer } from './menu-drawer';
import { hkTabs, hkTab, hkAccordion, hkAccordionItem, hkModal } from './disclosure';
import { SHOPPER_TAGS } from './shopper';
import { hkPredictiveSearch } from './predictive-search';
import { hkFilters } from './filters';

export const BASE_TAGS = [hkSection, hkContainer, hkStack, hkCluster, hkGrid, hkCell, hkColumns, hkHeading, hkText, hkRichText, hkImage, hkButton, hkCard, hkBadge, hkIcon, hkSearchForm, hkPrice, hkProductCard, hkProductGrid,
  hkProductGallery, hkPagination, hkLocaleSwitch, hkCustomer, hkCustomerName, hkPaymentIcons, hkVariantPicker, hkCombinedListing, hkAddToCart, hkCartCount, hkCartItems, hkCartSummary, hkCartDrawer, hkInlineCheckout, hkNewsletterForm, hkContactForm, hkAppBlock, hkCustomHtml, hkAnnouncement, hkVideo, hkMap, hkIllustration, hkCountdown, hkScript, hkCarousel, hkMenuDrawer, hkTabs, hkTab, hkAccordion, hkAccordionItem, hkModal, ...SHOPPER_TAGS, hkPredictiveSearch, hkFilters, hkSectionGroup];
/** For a theme editor's preview: the same tags, but `hk-app-block` prints a still box instead of a frame. */
export function createPreviewRegistry(): TagRegistry {
  const r = new TagRegistry();
  for (const t of BASE_TAGS) r.register(t.name === 'hk-app-block' ? hkAppBlockPreview : t);
  return r;
}

export function createDefaultRegistry(): TagRegistry {
  const r = new TagRegistry();
  for (const t of BASE_TAGS) r.register(t);
  return r;
}
export { formatMoney };
export * from './css';
export * from './attrs';
export * from './layout';
export * from './media-css';
export { hkIllustration } from './illustration';
export { sanitizeSvg } from './svg-sanitize';
export * from './content';
export * from './commerce';
export { sanitizeRichText } from './sanitize';
export { sanitizeCustomHtml, CUSTOM_HTML_EMBED_HOSTS, type CustomHtmlOptions } from './sanitize-custom';
export { sanitizeScopedCss, CSS_Z_MAX, type ScopedCssOptions } from './sanitize-css';
export { hkCustomHtml, CUSTOM_HTML_MAX, CUSTOM_CSS_MAX } from './custom-html';
export { hkAnnouncement, ANNOUNCEMENT_SLOTS } from './announcement';
export { hkVideo, hkMap, MEDIA_STRINGS, ASPECTS, coordinate, osmUrls } from './media';
export { hkCountdown, countdownEnd, COUNTDOWN_STRINGS } from './countdown';
export { hkScript } from './script';
export { hkCarousel, CAROUSEL_STRINGS, CAROUSEL_CSS } from './carousel';
export { hkMenuDrawer, MENU_DRAWER_CSS } from './menu-drawer';
export { hkTabs, hkTab, hkAccordion, hkAccordionItem, hkModal, TABS_CSS, ACCORDION_CSS, MODAL_CSS } from './disclosure';
export { hkStickyAtc, hkQuickView, hkWishlist, hkWishlistPage, hkCompare, hkCompareTable, SHOPPER_TAGS } from './shopper';
export { INTERACTION_STRINGS } from './interaction-strings';
export { hkIcon, iconSvg, iconSize, iconStroke, isIconName, isMediaIcon, mediaIconHtml, FLIP_CSS, MEDIA_ICON_CSS } from './icon';
export { ICONS, ICON_NAMES, FLIP_ICONS } from './icons';
export { hkSearchForm, VISUALLY_HIDDEN_CSS } from './search';
export { hkPredictiveSearch, PSEARCH_CSS } from './predictive-search';
export { hkFilters, FILTERS_CSS } from './filters';
export { pickVariant, srcsetOf, candidatesOf, type ImageRef, type ImageCandidate } from './image-src';
export { hkProductGallery, GALLERY_CSS, LIGHTBOX_CSS } from './gallery';
export { hkPagination, hkLocaleSwitch, PAGINATION_CSS } from './pagination';
export { hkCombinedListing } from './combined-listing';
export { hkVariantPicker, hkAddToCart, hkCartCount, hkCartItems, hkCartSummary, hkCartDrawer } from './cart';
export { hkSectionGroup } from './group';
export { hkInlineCheckout, CHECKOUT_EMBED_PATH } from './inline-checkout';
export { hkAppBlock, hkAppBlockPreview } from './app-block';
export { hkNewsletterForm } from './newsletter';
export { hkContactForm, CONTACT_LIMITS } from './contact';
export { COMMERCE_STRINGS } from './strings';
export { imagesOf, variantsOf, optionsOf, selectedVariant, qtyRules } from './product-view';
