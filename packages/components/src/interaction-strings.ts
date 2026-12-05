const L = (ar: string, en: string) => ({ ar, en });

/** Words the interaction tags print. A theme overrides any of them in its locale files. */
export const INTERACTION_STRINGS: Record<string, { ar: string; en: string }> = {
  tabs_label: L('تبويبات', 'Tabs'),
  quick_view: L('عرض سريع', 'Quick view'),
  quick_view_for: L('عرض سريع لـ', 'Quick view of'),
  quick_view_loading: L('جارٍ التحميل', 'Loading'),
  quick_view_failed: L('تعذر تحميل المنتج', 'Could not load this product'),
  view_details: L('عرض تفاصيل المنتج', 'View full details'),
  unavailable: L('غير متاح', 'Unavailable'),
  wishlist_add: L('أضف إلى المفضلة', 'Add to wishlist'),
  wishlist_remove: L('إزالة من المفضلة', 'Remove from wishlist'),
  wishlist_title: L('المفضلة', 'Wishlist'),
  wishlist_empty: L('لم تحفظ أي منتجات بعد', 'You have not saved any products yet'),
  wishlist_js: L('فعّل JavaScript لعرض المفضلة', 'Turn on JavaScript to see your wishlist'),
  remove: L('إزالة', 'Remove'),
  compare_add: L('أضف للمقارنة', 'Add to compare'),
  compare_remove: L('إزالة من المقارنة', 'Remove from compare'),
  compare_limit: L('يمكنك مقارنة حتى {n} منتجات', 'You can compare up to {n} products'),
  compare_open: L('عرض المقارنة', 'View comparison'),
  compare_caption: L('مقارنة المنتجات', 'Product comparison'),
  compare_empty: L('اختر منتجين على الأقل للمقارنة', 'Pick at least 2 products to compare'),
  compare_more: L('اختر منتجًا آخر على الأقل للمقارنة', 'Pick at least one more product to compare'),
  compare_js: L('فعّل JavaScript لعرض المقارنة', 'Turn on JavaScript to see the comparison'),
  compare_price: L('السعر', 'Price'),
  compare_availability: L('التوفر', 'Availability'),
  compare_in_stock: L('متوفر', 'In stock'),
  psearch_label: L('بحث في المتجر', 'Search the store'),
  psearch_products: L('المنتجات', 'Products'),
  psearch_collections: L('الأقسام', 'Collections'),
  psearch_pages: L('الصفحات', 'Pages'),
  psearch_queries: L('اقتراحات البحث', 'Suggestions'),
  psearch_see_all: L('عرض كل النتائج لـ «{q}»', 'See all results for "{q}"'),
  psearch_none: L('لا توجد نتائج', 'No results'),
  psearch_count: L('{n} نتيجة', '{n} results'),
  compare_description: L('الوصف', 'Description'),
};

export const fill = (s: string, vars: Record<string, string | number>): string =>
  s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
