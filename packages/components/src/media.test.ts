import { describe, it, expect } from 'vitest';
import { defaultUrl, type TagRenderContext } from '@hekana/sneferu-core';
import { createDefaultRegistry, osmUrls } from './index';

const r = createDefaultRegistry();
const render = (tag: string, props: Record<string, unknown>, locale: 'ar' | 'en' = 'en', t: (k: string) => string = (k) => k) => {
  const css: string[] = [];
  const c: TagRenderContext = { id: 'c1', css: (x) => css.push(x), controller: () => {}, data: {}, locale, dir: locale === 'ar' ? 'rtl' : 'ltr', t, renderChildren: () => '', url: (p) => defaultUrl(p, locale) };
  return { html: r.get(tag)!.render(props, c), css: css.join('\n') };
};

describe('hk-video', () => {
  it('embeds YouTube only through youtube-nocookie.com, lazily and titled', () => {
    const { html, css } = render('hk-video', { src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLx&t=42', label: 'Our "story"' });
    expect(html).toBe(
      '<div class="sn-c1 sn-embed sn-video"><iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" title="Our &quot;story&quot;" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox" allow="encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe></div>',
    );
    expect(css).toContain('.sn-c1{aspect-ratio:16 / 9}');
  });

  it('rejects an id carrying a quote instead of escaping it', () => {
    expect(render('hk-video', { src: 'https://youtu.be/dQw4w9"XcQ' }).html).toBe('');
    expect(render('hk-video', { src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=x"><script>' }).html).toBe('');
  });

  it('embeds Vimeo with do-not-track', () => {
    const { html } = render('hk-video', { src: 'https://vimeo.com/76979871', aspect: '4:3' });
    expect(html).toContain('<iframe src="https://player.vimeo.com/video/76979871?dnt=1" title="Video"');
  });

  it('autoplays only muted, and loops a YouTube video through its own playlist', () => {
    expect(render('hk-video', { src: 'https://youtu.be/dQw4w9WgXcQ', autoplay: true, loop: true }).html).toContain(
      'src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&amp;mute=1&amp;playsinline=1&amp;loop=1&amp;playlist=dQw4w9WgXcQ" title="Video" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox" allow="autoplay; encrypted-media; fullscreen; picture-in-picture"',
    );
    expect(render('hk-video', { src: 'https://vimeo.com/76979871', autoplay: true }).html).toContain('src="https://player.vimeo.com/video/76979871?dnt=1&amp;autoplay=1&amp;muted=1"');
    expect(render('hk-video', { src: 'https://vimeo.com/76979871', autoplay: 'true' }).html).not.toContain('autoplay');
  });

  it('plays a video file with controls, no preload and a safe poster', () => {
    const { html } = render('hk-video', { src: 'https://cdn.example.com/a.mp4', poster: { url: 'https://cdn.example.com/a.webp' }, aspect: '9:16' }, 'ar');
    expect(html).toBe('<div class="sn-c1 sn-embed sn-video"><video src="https://cdn.example.com/a.mp4" controls playsinline preload="none" poster="https://cdn.example.com/a.webp" aria-label="فيديو"></video></div>');
    expect(render('hk-video', { src: '/assets/a.webm', poster: 'javascript:alert(1)' }).html).not.toContain('poster');
    expect(render('hk-video', { src: '/assets/a.webm', autoplay: true, loop: true }).html).toContain('controls playsinline autoplay muted loop aria-label="Video"');
  });

  it('plays a .mov file without a type that would make a browser skip it', () => {
    const { html } = render('hk-video', { src: 'https://cdn.example.com/a.mov' });
    expect(html).toContain('<video src="https://cdn.example.com/a.mov" controls playsinline preload="none"');
    expect(html).not.toContain('quicktime');
  });

  it('prints nothing for anything that is not a supported video', () => {
    for (const src of ['javascript:alert(1)', 'data:video/mp4;base64,AAAA', 'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ', 'https://example.com/page', '//evil.com/a.mp4', 'http://example.com/a.mp4', '', undefined, 5])
      expect(render('hk-video', { src }).html, String(src)).toBe('');
  });

  it('takes its fallback title from the theme locale, then the built-in words', () => {
    expect(render('hk-video', { src: 'https://youtu.be/dQw4w9WgXcQ' }, 'ar', (k) => (k === 'video_title' ? 'فيديو المتجر' : k)).html).toContain('title="فيديو المتجر"');
    expect(render('hk-video', { src: 'https://youtu.be/dQw4w9WgXcQ', aspect: 'bogus' }).css).toContain('aspect-ratio:16 / 9');
  });
});

describe('hk-map', () => {
  it('frames OpenStreetMap at the point with a marker, an address and a link', () => {
    const { html, css } = render('hk-map', { lat: 30.0444, lng: 31.2357, zoom: 15, address: 'Tahrir Sq.\n<Cairo>' });
    expect(html).toMatch(/^<div class="sn-c1 sn-map"><div class="sn-embed"><iframe src="https:\/\/www\.openstreetmap\.org\/export\/embed\.html\?bbox=31\.22[0-9]*%2C30\.03[0-9]*%2C31\.24[0-9]*%2C30\.05[0-9]*&amp;layer=mapnik&amp;marker=30\.0444%2C31\.2357" title="Map" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" sandbox="[^"]+"><\/iframe><\/div>/);
    expect(html).toContain('<address class="sn-map-address">Tahrir Sq.\n&lt;Cairo&gt;</address>');
    expect(html).toContain('<a class="sn-map-link" href="https://www.openstreetmap.org/?mlat=30.0444&amp;mlon=31.2357#map=15/30.0444/31.2357">Open in maps</a>');
    expect(css).toContain('min-block-size:44px');
  });

  it('reads coordinates written as text, in Arabic, with its own link label', () => {
    const { html } = render('hk-map', { lat: '30.0444', lng: '31.2357', label: 'فرعنا', linkLabel: 'الاتجاهات' }, 'ar');
    expect(html).toContain('title="فرعنا"');
    expect(html).toContain('>الاتجاهات</a>');
    expect(render('hk-map', { lat: 30, lng: 31 }, 'ar').html).toContain('>افتح في الخرائط</a>');
    expect(render('hk-map', { lat: 30, lng: 31, showLink: false }).html).not.toContain('<a ');
  });

  it('clamps zoom and widens the box as it zooms out', () => {
    expect(osmUrls(30, 31, 99)!.zoom).toBe(19);
    expect(osmUrls(30, 31, -4)!.zoom).toBe(1);
    expect(osmUrls(30, 31, 'x')!.zoom).toBe(15);
    expect(osmUrls(30, 31, undefined)!.zoom).toBe(15);
    const box = (z: number) => Number(/bbox=([^%]+)/.exec(osmUrls(30, 31, z)!.embed)![1]);
    expect(box(6)).toBeLessThan(box(12));
    expect(osmUrls(84.9, 179.9, 1)!.embed).toMatch(/bbox=[-0-9.]+%2C[-0-9.]+%2C180%2C85&/);
  });

  it('prints nothing for a point off the map or a value that is not a number', () => {
    const bad: Array<[unknown, unknown]> = [[91, 0], [0, 181], [-86, 0], ['', ''], [undefined, 31], ['30;alert(1)', 31], ['0x1E', 31], ['1e1', 31], [NaN, 31], [Infinity, 0], ['30"><script>', 31], [{}, 31]];
    for (const [lat, lng] of bad) expect(render('hk-map', { lat, lng }).html, `${String(lat)},${String(lng)}`).toBe('');
  });
});
