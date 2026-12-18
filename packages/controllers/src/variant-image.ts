/** Which product photo a variant selection should bring up in the gallery. Pure, no DOM. */

/** A stable identity for a photo URL: same file behind a different origin, size suffix, extension or query still matches. */
export function imageKey(u: string): string {
  let p = u.trim();
  if (!p) return '';
  try {
    p = new URL(p, 'https://x.invalid').pathname;
  } catch {
    p = p.split(/[?#]/)[0] ?? '';
  }
  try {
    p = decodeURIComponent(p);
  } catch {
    /* keep the raw path */
  }
  return p.replace(/(\.v\d+)?(\.w\d+)?\.(jpe?g|png|webp|avif|gif|svg)$/i, '');
}

/** Index of the slide showing `image`, or -1. Exact URL first, then the normalised key. */
export function findSlide(srcs: ReadonlyArray<string | null | undefined>, image: string): number {
  if (!image) return -1;
  const exact = srcs.findIndex((s) => s === image);
  if (exact >= 0) return exact;
  const k = imageKey(image);
  return k ? srcs.findIndex((s) => !!s && imageKey(s) === k) : -1;
}

interface Swatch {
  image?: string | null;
}
interface OptionCfg {
  values?: unknown[];
  swatches?: Swatch[];
}
interface VariantCfg {
  options: string[];
  image?: string | null;
}

const swatchImage = (o: OptionCfg | undefined, value: string | undefined): string | undefined => {
  if (!o || value === undefined || !Array.isArray(o.values)) return undefined;
  const i = o.values.map(String).indexOf(value);
  const img = i >= 0 ? o.swatches?.[i]?.image : undefined;
  return typeof img === 'string' && img ? img : undefined;
};

/**
 * The image to show for the current selection: the full variant's own image; else the photo every variant that fits the values
 * chosen so far agrees on (colour picked, size not yet); else the image of the option value
 * the shopper just changed; else the image of any other selected option value (last group first).
 * `values[i]` is the selected value of option i (undefined while not chosen); `changed` is the option index just touched.
 */
export function imageForSelection(
  options: ReadonlyArray<OptionCfg> | undefined,
  variants: ReadonlyArray<VariantCfg>,
  values: ReadonlyArray<string | undefined>,
  changed = -1,
): string | undefined {
  if (values.length && values.every((v) => v !== undefined)) {
    const v = variants.find((x) => x.options.length === values.length && x.options.every((o, i) => o === values[i]));
    if (v && typeof v.image === 'string' && v.image) return v.image;
  }
  // Some values still unchosen (a colour picked, the size not yet): the one photo all variants that fit what is chosen share.
  if (values.some((v) => v !== undefined)) {
    const photos = new Set(
      variants
        .filter((x) => x.options.length === values.length && typeof x.image === 'string' && !!x.image && values.every((v, i) => v === undefined || x.options[i] === v))
        .map((x) => x.image as string),
    );
    if (photos.size === 1) return [...photos][0];
  }
  if (!options) return undefined;
  if (changed >= 0) {
    const own = swatchImage(options[changed], values[changed]);
    if (own) return own;
  }
  for (let i = values.length - 1; i >= 0; i--) {
    const img = swatchImage(options[i], values[i]);
    if (img) return img;
  }
  return undefined;
}
