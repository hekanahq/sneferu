import type { TagRenderContext } from '@hekana/sneferu-core';

type S = Record<string, { ar: string; en: string }>;

/** The built-in words of the commerce tags (see HkTag.strings). */
export const COMMERCE_STRINGS: S = {
  add_to_cart: { ar: 'أضف للسلة', en: 'Add to cart' },
  choose_options: { ar: 'اختر الخيارات', en: 'Choose options' },
  sold_out: { ar: 'نفد المخزون', en: 'Sold out' },
  quantity: { ar: 'الكمية', en: 'Quantity' },
  quantity_decrease: { ar: 'تقليل الكمية', en: 'Decrease quantity' },
  quantity_increase: { ar: 'زيادة الكمية', en: 'Increase quantity' },
  variant: { ar: 'النوع', en: 'Variant' },
  option: { ar: 'خيار', en: 'Option' },
  cart: { ar: 'السلة', en: 'Cart' },
  view_cart: { ar: 'عرض السلة', en: 'View cart' },
  cart_empty: { ar: 'سلتك فاضية', en: 'Your cart is empty' },
  subtotal: { ar: 'المجموع', en: 'Subtotal' },
  checkout: { ar: 'إتمام الشراء', en: 'Checkout' },
  close: { ar: 'إغلاق', en: 'Close' },
  menu: { ar: 'القائمة', en: 'Menu' },
  zoom_image: { ar: 'تكبير الصورة', en: 'Zoom image' },
  zoom: { ar: 'تكبير', en: 'Zoom' },
  previous_image: { ar: 'الصورة السابقة', en: 'Previous image' },
  next_image: { ar: 'الصورة التالية', en: 'Next image' },
  product_video: { ar: 'فيديو المنتج', en: 'Product video' },
  image: { ar: 'صورة', en: 'Image' },
  pagination: { ar: 'التنقل بين الصفحات', en: 'Pagination' },
  previous_page: { ar: 'الصفحة السابقة', en: 'Previous page' },
  next_page: { ar: 'الصفحة التالية', en: 'Next page' },
  page: { ar: 'صفحة', en: 'Page' },
  order_form: { ar: 'نموذج الطلب', en: 'Order form' },
};

/** The page's text for `key`, else the built-in one (the key itself means "no translation"). */
export function str(c: TagRenderContext, key: string, builtin: S = COMMERCE_STRINGS): string {
  const t = c.t(key);
  return t && t !== key ? t : (builtin[key]?.[c.locale] ?? key);
}
