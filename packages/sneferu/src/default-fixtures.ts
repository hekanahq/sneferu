import type { FixtureProduct, FixtureSet, Fixtures } from '@hekana/sneferu-compiler';

/**
 * The fixture set `sneferu init` writes into `fixtures/`: a small general store
 * with 12 products, 3 collections, header and footer menus and the about, contact
 * and FAQ pages, in Arabic and English. Images are local SVG placeholders.
 */

type L = 'ar' | 'en';
interface P {
  h: string; en: string; ar: string; price: number; compare?: number; hue: string;
  opt?: { en: string; ar: string; values: { en: string; ar: string }[] }[]; soldOut?: boolean; tags: string[];
}

const P: P[] = [
  { h: 'cotton-tee', en: 'Cotton T-shirt', ar: 'تيشيرت قطن', price: 39900, hue: '#cfe3e8', tags: ['clothing'],
    opt: [{ en: 'Size', ar: 'المقاس', values: [{ en: 'S', ar: 'S' }, { en: 'M', ar: 'M' }, { en: 'L', ar: 'L' }] }, { en: 'Color', ar: 'اللون', values: [{ en: 'White', ar: 'أبيض' }, { en: 'Black', ar: 'أسود' }] }] },
  { h: 'canvas-tote', en: 'Canvas tote bag', ar: 'شنطة قماش', price: 29900, compare: 34900, hue: '#e8dcc4', tags: ['bags'] },
  { h: 'ceramic-mug', en: 'Ceramic mug', ar: 'كوب سيراميك', price: 18900, compare: 24900, hue: '#dfe8d4', tags: ['home'] },
  { h: 'leather-wallet', en: 'Leather wallet', ar: 'محفظة جلد', price: 79900, hue: '#e3d2c0', tags: ['accessories'],
    opt: [{ en: 'Color', ar: 'اللون', values: [{ en: 'Brown', ar: 'بني' }, { en: 'Black', ar: 'أسود' }] }] },
  { h: 'desk-lamp', en: 'Desk lamp', ar: 'أباجورة مكتب', price: 129900, hue: '#f0e6b8', tags: ['home'] },
  { h: 'notebook', en: 'Notebook', ar: 'نوتبوك', price: 14900, hue: '#d4dde8', tags: ['stationery'],
    opt: [{ en: 'Size', ar: 'المقاس', values: [{ en: 'A5', ar: 'A5' }, { en: 'A6', ar: 'A6' }] }] },
  { h: 'sneakers', en: 'Everyday sneakers', ar: 'حذاء رياضي', price: 159900, compare: 189900, hue: '#d9e0e3', tags: ['shoes'],
    opt: [{ en: 'Size', ar: 'المقاس', values: [{ en: '40', ar: '40' }, { en: '41', ar: '41' }, { en: '42', ar: '42' }, { en: '43', ar: '43' }] }] },
  { h: 'zip-hoodie', en: 'Zip hoodie', ar: 'هودي بسحاب', price: 119900, hue: '#c9d6cc', tags: ['clothing'],
    opt: [{ en: 'Size', ar: 'المقاس', values: [{ en: 'S', ar: 'S' }, { en: 'M', ar: 'M' }, { en: 'L', ar: 'L' }] }] },
  { h: 'water-bottle', en: 'Steel water bottle', ar: 'زجاجة مياه ستانلس', price: 24900, hue: '#cde0ea', tags: ['home'] },
  { h: 'sunglasses', en: 'Sunglasses', ar: 'نظارة شمس', price: 69900, hue: '#ead9c4', tags: ['accessories'] },
  { h: 'scented-candle', en: 'Scented candle', ar: 'شمعة معطرة', price: 21900, hue: '#efe4cf', tags: ['home'],
    opt: [{ en: 'Scent', ar: 'الرائحة', values: [{ en: 'Cedar', ar: 'أرز' }, { en: 'Citrus', ar: 'حمضيات' }, { en: 'Vanilla', ar: 'فانيلا' }] }] },
  { h: 'daily-backpack', en: 'Daily backpack', ar: 'شنطة ظهر', price: 139900, compare: 159900, hue: '#cfd8c4', tags: ['bags'], soldOut: true },
];

const COLLECTIONS: Record<string, { en: string; ar: string; en_d: string; ar_d: string; of: string[] }> = {
  featured: { en: 'Featured', ar: 'مختارات', en_d: 'Our everyday favourites.', ar_d: 'ما نرشحه كل يوم.', of: ['cotton-tee', 'ceramic-mug', 'desk-lamp', 'sneakers', 'water-bottle', 'scented-candle'] },
  new: { en: 'New arrivals', ar: 'وصل حديثًا', en_d: 'Just landed.', ar_d: 'وصل للتو.', of: ['zip-hoodie', 'water-bottle', 'sunglasses', 'scented-candle', 'daily-backpack', 'canvas-tote'] },
  sale: { en: 'Sale', ar: 'تخفيضات', en_d: 'Reduced prices while stock lasts.', ar_d: 'أسعار مخفضة حتى نفاد الكمية.', of: ['canvas-tote', 'ceramic-mug', 'sneakers', 'daily-backpack'] },
};

const svg = (label: string, hue: string, shade: boolean): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">` +
  `<rect width="600" height="600" fill="${hue}"/>` +
  `<circle cx="300" cy="270" r="${shade ? 120 : 150}" fill="#ffffff" fill-opacity="0.55"/>` +
  `<rect x="${shade ? 210 : 170}" y="${shade ? 330 : 400}" width="${shade ? 180 : 260}" height="${shade ? 24 : 18}" rx="9" fill="#1f2937" fill-opacity="0.35"/>` +
  `<text x="300" y="285" text-anchor="middle" font-family="sans-serif" font-size="56" fill="#1f2937" fill-opacity="0.7">${label}</text></svg>\n`;

function product(p: P, l: L): FixtureProduct {
  const base = `images/${p.h}`;
  const out: FixtureProduct = {
    title: p[l], price: p.price, ...(p.compare ? { compare_at: p.compare } : {}),
    image: `${base}-1.svg`, images: [`${base}-1.svg`, `${base}-2.svg`],
    description: l === 'ar' ? `<p>${p.ar}. مثال لوصف المنتج في المعاينة.</p>` : `<p>${p.en}. Sample product copy for previews.</p>`,
    excerpt: p[l], tags: p.tags, category: p.tags[0] === 'home' ? 'featured' : 'new', kind: 'physical',
  };
  if (p.soldOut) out.available = false;
  if (p.opt) {
    out.options = p.opt.map((o) => ({ name: o[l], values: o.values.map((v) => v[l]) }));
    const combos = p.opt.reduce<string[][]>((acc, o) => acc.flatMap((c) => o.values.map((v) => [...c, v[l]])), [[]]);
    out.variants = combos.map((c, n) => ({
      title: c.join(' / '), price: p.price + (n % 3 === 2 ? 2000 : 0), ...(p.compare ? { compare_at: p.compare } : {}),
      options: c, available: p.h === 'zip-hoodie' ? c[0] !== 'L' : true, image: `${base}-${n % 2 === 0 ? 1 : 2}.svg`,
    }));
    delete out.price;
    delete out.compare_at;
  }
  return out;
}

const T = {
  ar: { name: 'متجر تجريبي', tag: 'منتجات يومية بسيطة', home: 'الرئيسية', all: 'كل المنتجات', about: 'من نحن', contact: 'تواصل معنا', faq: 'الأسئلة الشائعة', search: 'بحث', links: 'روابط', main: 'القائمة الرئيسية' },
  en: { name: 'Demo Store', tag: 'Simple everyday goods', home: 'Home', all: 'All products', about: 'About us', contact: 'Contact', faq: 'FAQ', search: 'Search', links: 'Links', main: 'Main menu' },
} as const;

const PAGES: Record<L, Record<'about' | 'contact' | 'faq', { title: string; body_html: string }>> = {
  ar: {
    about: { title: 'من نحن', body_html: '<h2>متجر صغير يهتم بالتفاصيل</h2><p>نختار منتجات يومية بسيطة ونوصلها حتى باب البيت.</p><p>هذه الصفحة نص تجريبي يظهر في المعاينة.</p>' },
    contact: { title: 'تواصل معنا', body_html: '<p>البريد الإلكتروني: hello@example.com</p><p>الهاتف: 01000000000</p><p>من السبت إلى الخميس، من 10 صباحًا إلى 6 مساءً.</p>' },
    faq: { title: 'الأسئلة الشائعة', body_html: '<h3>كم يستغرق الشحن؟</h3><p>من يومين إلى 4 أيام عمل داخل مصر.</p><h3>هل يمكنني إرجاع المنتج؟</h3><p>نعم، خلال 14 يومًا إذا كان المنتج ما زال جديدًا.</p><h3>طرق الدفع؟</h3><p>الدفع عند الاستلام أو بالبطاقة.</p>' },
  },
  en: {
    about: { title: 'About us', body_html: '<h2>A small store that cares about details</h2><p>We pick simple everyday products and deliver them to your door.</p><p>This page is placeholder copy shown in previews.</p>' },
    contact: { title: 'Contact', body_html: '<p>Email: hello@example.com</p><p>Phone: 01000000000</p><p>Saturday to Thursday, 10am to 6pm.</p>' },
    faq: { title: 'FAQ', body_html: '<h3>How long does shipping take?</h3><p>Two to four working days within Egypt.</p><h3>Can I return an item?</h3><p>Yes, within 14 days if it is unused.</p><h3>How can I pay?</h3><p>Cash on delivery or by card.</p>' },
  },
};

export function defaultFixtures(): Fixtures {
  const out: Fixtures = {};
  for (const l of ['ar', 'en'] as const) {
    const t = T[l];
    const set: FixtureSet = {
      store: { name: t.name, logo: 'images/logo.svg', tagline: t.tag, email: 'hello@example.com', phone: '01000000000' },
      products: Object.fromEntries(P.map((p) => [p.h, product(p, l)])),
      collections: Object.fromEntries(Object.entries(COLLECTIONS).map(([h, c]) => [h, { title: c[l], description: c[`${l}_d`], products: c.of }])),
      menus: {
        main: { title: t.main, items: [
          { title: t.home, url: '/' },
          { title: t.all, url: '/products', children: Object.entries(COLLECTIONS).map(([h, c]) => ({ title: c[l], url: `/category/${h}` })) },
          { title: t.about, url: '/pages/about' }, { title: t.contact, url: '/pages/contact' },
        ] },
        footer: { title: t.links, items: [
          { title: t.all, url: '/products' }, { title: t.search, url: '/search' },
          { title: t.about, url: '/pages/about' }, { title: t.contact, url: '/pages/contact' }, { title: t.faq, url: '/pages/faq' },
        ] },
      },
      pages: PAGES[l],
    };
    out[l] = set;
  }
  return out;
}

/** Theme-relative path to file text: JSON per kind with `ar` and `en` blocks, plus the SVG images. */
export function defaultFixtureFiles(): Record<string, string> {
  const fx = defaultFixtures();
  const files: Record<string, string> = {};
  for (const kind of ['store', 'products', 'collections', 'menus', 'pages'] as const) {
    files[`fixtures/${kind}.json`] = `${JSON.stringify({ ar: fx.ar![kind], en: fx.en![kind] }, null, 2)}\n`;
  }
  for (const p of P) {
    files[`fixtures/images/${p.h}-1.svg`] = svg(String(P.indexOf(p) + 1), p.hue, false);
    files[`fixtures/images/${p.h}-2.svg`] = svg(String(P.indexOf(p) + 1), p.hue, true);
  }
  files['fixtures/images/logo.svg'] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 48" width="160" height="48"><rect width="160" height="48" rx="8" fill="#1f2937"/><text x="80" y="31" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#ffffff">Demo</text></svg>\n`;
  return files;
}
