import { describe, expect, it } from 'vitest';
import { sampleVideo } from './sample-video';

describe('the dev preview sample video', () => {
  it('is a small MP4, served whole or by byte range', () => {
    const all = sampleVideo(undefined);
    expect(all.status).toBe(200);
    expect(all.body.subarray(4, 8).toString()).toBe('ftyp');
    expect(all.body.length).toBeLessThan(10_000);
    const head = sampleVideo('bytes=0-1');
    expect(head.status).toBe(206);
    expect(head.headers['content-range']).toBe(`bytes 0-1/${all.body.length}`);
    expect(head.body).toHaveLength(2);
    expect(sampleVideo('bytes=-10').body).toEqual(all.body.subarray(-10));
    expect(sampleVideo('bytes=999999-').status).toBe(416);
  });
});
