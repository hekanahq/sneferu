import { describe, it, expect } from 'vitest';
import { parseVideoUrl } from './embed';

const YT = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ';

describe('parseVideoUrl', () => {
  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com/watch?v=dQw4w9WgXcQ&t=42s',
    'https://m.youtube.com/watch?feature=share&v=dQw4w9WgXcQ',
    'http://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ?si=abc',
    'youtu.be/dQw4w9WgXcQ',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube.com/live/dQw4w9WgXcQ?feature=share',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0',
    'HTTPS://WWW.YOUTUBE.COM/watch?v=dQw4w9WgXcQ',
    '  https://youtu.be/dQw4w9WgXcQ  ',
  ])('reads a YouTube id from %s', (url) => {
    expect(parseVideoUrl(url)).toEqual({ provider: 'youtube', id: 'dQw4w9WgXcQ', embed: YT });
  });

  it.each([
    ['https://vimeo.com/76979871', 'https://player.vimeo.com/video/76979871?dnt=1'],
    ['vimeo.com/76979871', 'https://player.vimeo.com/video/76979871?dnt=1'],
    ['https://vimeo.com/76979871/abcdef1234', 'https://player.vimeo.com/video/76979871?dnt=1&h=abcdef1234'],
    ['https://vimeo.com/channels/staffpicks/76979871', 'https://player.vimeo.com/video/76979871?dnt=1'],
    ['https://vimeo.com/groups/shorts/videos/76979871', 'https://player.vimeo.com/video/76979871?dnt=1'],
    ['https://player.vimeo.com/video/76979871', 'https://player.vimeo.com/video/76979871?dnt=1'],
    ['https://player.vimeo.com/video/76979871?h=abcdef1234&badge=0', 'https://player.vimeo.com/video/76979871?dnt=1&h=abcdef1234'],
  ])('reads a Vimeo id from %s', (url, embed) => {
    expect(parseVideoUrl(url)).toMatchObject({ provider: 'vimeo', id: '76979871', embed });
  });

  it.each([
    ['https://cdn.example.com/media/intro.mp4', 'video/mp4'],
    ['https://cdn.example.com/media/intro.webm?v=2', 'video/webm'],
    ['https://cdn.example.com/a.OGV', 'video/ogg'],
    ['https://cdn.example.com/media/intro.MOV', 'video/quicktime'],
    ['/assets/intro.mp4', 'video/mp4'],
  ])('accepts the video file %s', (url, type) => {
    expect(parseVideoUrl(url)).toEqual({ provider: 'file', url, type });
  });

  it.each([
    '', '   ', 'not a url', 42, null, undefined, { url: 'https://youtu.be/dQw4w9WgXcQ' },
    'javascript:alert(1)', 'JaVaScRiPt:alert(1)//.mp4', 'data:video/mp4;base64,AAAA', 'data:text/html,<script>alert(1)</script>',
    'vbscript:x.mp4', 'file:///etc/passwd.mp4', 'blob:https://x/y.mp4',
    'http://cdn.example.com/intro.mp4', '//cdn.example.com/intro.mp4', 'intro.mp4', '\\\\evil.com\\x.mp4',
    'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ', 'https://evil.com/youtube.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com@evil.com/watch?v=dQw4w9WgXcQ', 'https://user@www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://notyoutube.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be.evil.com/dQw4w9WgXcQ', 'https://evilvimeo.com/76979871',
    'https://vimeo.com.evil.com/76979871', 'https://www.youtube.com:8443/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/watch?v=dQw4w9WgXc', 'https://www.youtube.com/watch?v=dQw4w9WgXcQQ',
    'https://www.youtube.com/watch?v=dQw4w9Wg"Q1', "https://youtu.be/dQw4w9W'XcQ", 'https://youtu.be/dQw4w9<XcQ>',
    'https://youtu.be/dQw4w9WgXcQ" onload="alert(1)', 'https://www.youtube.com/watch?vv=dQw4w9WgXcQ',
    'https://www.youtube.com/playlist?list=PL123', 'https://www.youtube.com/embed/dQw4w9WgXcQ/extra',
    'https://vimeo.com/76979871/NOTHEX!', 'https://vimeo.com/0', 'https://vimeo.com/abc', 'https://vimeo.com/1/2/3',
    'https://player.vimeo.com/video/76979871?h=zz', 'https://cdn.example.com/intro.mp4.html', 'https://cdn.example.com/intro',
    'https://cdn.example.com/intro.avi', 'https://cdn.example.com/a b.mp4', 'https://cdn.example.com/a.mp4\u0000',
    'https://x.com/a\n.mp4', `https://x.com/${'a'.repeat(2100)}.mp4`,
  ])('rejects %s', (url) => {
    expect(parseVideoUrl(url)).toBeNull();
  });
});
