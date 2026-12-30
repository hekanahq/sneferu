/**
 * The shapes a host passes to the runtime for each page type (RenderOptions.scope) and the
 * payloads it stores (section groups, locale overrides). Types only: nothing here runs.
 * Money is in minor units (piastres).
 */
import type { GroupName } from './page-types';

export interface ThemeImage { url: string; srcset?: string; alt?: string; width?: number; height?: number }

export interface ThemeVariant {
  id: string; title: string; price: number; compare_at: number | null; available: boolean;
  /** One value per product option, in option order. */
  options: string[];
  image: ThemeImage | null;
}

export interface ThemeCombinedListingMember {
  product_id: string; title: string; label: string; handle: string; url: string;
  image: string | null; swatch_color: string | null; swatch_image: string | null;
  available: boolean; current: boolean;
}
export interface ThemeCombinedListing {
  id: string; option_label: string; display: string; members: ThemeCombinedListingMember[];
}

export interface ThemeProduct {
  id: string; title: string; handle: string; url: string;
  price: number; compare_at: number | null; price_min: number; price_max: number; available: boolean;
  image: ThemeImage | null; images: ThemeImage[];
  /** An optional product video; absent or null when the product has none. */
  video?: { url: string } | null;
  /** Sanitised HTML; print it with <hk-rich-text>. */
  description: string; excerpt: string;
  kind: 'physical' | 'digital'; digital_kind: 'code' | 'file' | 'manual' | null;
  tags: string[]; category: { handle: string; title: string; url: string } | null;
  options: { name: string; values: string[] }[];
  variants: ThemeVariant[];
  selected_variant: ThemeVariant | null; has_variants: boolean;
  min_quantity: number; quantity_step: number; max_quantity: number | null;
  /** Sibling products of a combined listing; null or absent when the product is not in one. */
  combined_listing?: ThemeCombinedListing | null;
}

export interface ThemePaginatePart { page: number; url: string; current: boolean }
export interface ThemePaginate {
  page: number; pages: number; per_page: number; total: number;
  prev_url: string; next_url: string; parts: ThemePaginatePart[];
}

/** Optional host data a collection page may offer; the default templates show them when present. */
export interface ThemeSortOption { value: string; label: string; url: string; active: boolean }
export interface ThemeFilter { name: string; values: { label: string; url: string; active: boolean; count?: number }[] }

/** One choice in a filter group. `value` is what the form sends, `count` how many products it leaves. */
export interface ThemeFacetValue { value: string; label: string; count: number; active: boolean }
/**
 * The filters of a collection or search page, ready for `<hk-filters>`. Prices are in minor units
 * (piastres); the form sends whole currency units.
 */
export interface ThemeFacets {
  /** The unfiltered page, where the form submits (`GET`). */
  action: string;
  /** Hidden fields the form keeps (the search terms, the sort order). */
  hidden: { name: string; value: string }[];
  price: { min: number; max: number; from: number | null; to: number | null } | null;
  in_stock: { count: number; active: boolean } | null;
  /** One group per product option (size, colour...). `param` is the form field name. */
  options: { name: string; param: string; values: ThemeFacetValue[] }[];
  tags: ThemeFacetValue[];
  /** How many filters are on. */
  active_count: number;
  /** The same page with every filter off. */
  clear_url: string;
  /** Products left after filtering. */
  total: number;
}

export interface ThemeCollectionPage {
  handle: string; title: string; description: string; url: string; image: ThemeImage | null;
  /** The products of the current page. */
  products: ThemeProduct[]; products_count: number;
  sort_options?: ThemeSortOption[]; filters?: ThemeFilter[]; facets?: ThemeFacets;
}
export interface ThemeSearch { terms: string; results: ThemeProduct[]; results_count: number; facets?: ThemeFacets }
export interface ThemeContentPage { title: string; body_html: string; handle: string; url: string }

/** A menu link as the host supplies it (`RenderContext.menus`): final URLs, nested at most 3 levels. */
export interface MenuItem { title: string; url: string; children?: MenuItem[] }
/** A menu as the host supplies it, keyed by handle in `RenderContext.menus`. */
export interface Menu { handle: string; title: string; items: MenuItem[] }
/** What `menu('main')` returns to a template: `active` / `child_active` are computed from `request.path`. */
export interface ThemeMenuItem { title: string; url: string; active: boolean; child_active: boolean; children: ThemeMenuItem[] }
export interface ThemeMenu { handle: string; title: string; items: ThemeMenuItem[] }

/** Built by the runtime on every page. */
export interface ThemeRequest {
  path: string; page_type: string; locale: 'ar' | 'en';
  /** True only while the theme editor renders the page for editing; false on every storefront render. */
  design_mode: boolean;
  /** True only when the page is rendered as a section-library thumbnail; false on every storefront render. */
  visual_preview_mode: boolean;
}
/**
 * The shopper, as templates see it on the server: always signed out. The page HTML is cached and
 * shared, so it never carries a name; `<hk-customer>` and `<hk-customer-name>` fill the real values in the browser.
 */
export interface ThemeCustomer { logged_in: boolean; first_name: string }
export interface ThemeLocalization { locale: 'ar' | 'en'; alternate_locale: 'ar' | 'en' | null; alternate_url: string }

/** One node of a stored page or group tree: a theme section with its blocks as children. */
/** `static: true` marks a block the template places itself (`<hk-block static="id" />`): its `id` is the id the schema declares in `staticBlocks`. */
export interface PageNode { id: string; type: string; props?: Record<string, unknown>; children?: PageNode[]; hidden?: boolean; static?: boolean }
/**
 * The shared section groups of an installation: one tree per group, rendered on every page.
 * A group that is absent falls back to the theme's defaults (artifact.groups); an empty array
 * renders nothing.
 */
export type SectionGroups = Partial<Record<GroupName, PageNode[]>>;
/** Merchant text overrides per language: locale key -> text. Only keys the artifact lists (localeKeys) apply. */
export type LocaleOverrides = Partial<Record<'ar' | 'en', Record<string, string>>>;
