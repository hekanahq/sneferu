/**
 * The video the dev preview gives one sample product: two seconds of a grey square moving on a
 * darker grey, generated with ffmpeg, so no third-party footage ships with the SDK.
 */
export const SAMPLE_VIDEO_PATH = '/__sample/video.mp4';

const BASE64 = [
  'AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAOHbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAB9AAAQAAAQAAAAAAAAAAAAAAAAEAAAAA',
  'AAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAArF0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAAB',
  'AAAAAAAAB9AAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAUAAAAFAAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAA',
  'AAEAAAfQAAAAAAABAAAAAAIpbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAwAAAAYABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRl',
  'b0hhbmRsZXIAAAAB1G1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAZRzdGJsAAAAvHN0c2QA',
  'AAAAAAAAAQAAAKxhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAUABQABIAAAASAAAAAAAAAABFUxhdmM1OS4zNy4xMDAgbGlieDI2NAAAAAAAAAAAAAAA',
  'GP//AAAAMmF2Y0MBQsAW/+EAGWdCwBamEQUCmwEQAAADABAAAAMBgPFi4RgBAAZoyEICEsgAAAAQcGFzcAAAAAEAAAABAAAAFGJ0cnQAAAAAAAAclAAAHJQA',
  'AAAYc3R0cwAAAAAAAAABAAAAGAAABAAAAAAUc3RzcwAAAAAAAAABAAAAAQAAABxzdHNjAAAAAAAAAAEAAAABAAAAGAAAAAEAAAB0c3RzegAAAAAAAAAAAAAA',
  'GAAAA8wAAAAtAAAAKgAAAC4AAAAfAAAAKQAAACkAAAAfAAAAKQAAACkAAAAcAAAAHwAAACkAAAApAAAAHwAAACkAAAAoAAAAGwAAAB4AAAAoAAAAKQAAAB4A',
  'AAAoAAAAJQAAABRzdGNvAAAAAAAAAAEAAAO3AAAAYnVkdGEAAABabWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAbWRpcmFwcGwAAAAAAAAAAAAAAAAtaWxzdAAA',
  'ACWpdG9vAAAAHWRhdGEAAAABAAAAAExhdmY1OS4yNy4xMDAAAAAIZnJlZQAABy1tZGF0AAACdAYF//9w3EXpvebZSLeWLNgg2SPu73gyNjQgLSBjb3JlIDE2',
  'NCByMzA5NSBiYWVlNDAwIC0gSC4yNjQvTVBFRy00IEFWQyBjb2RlYyAtIENvcHlsZWZ0IDIwMDMtMjAyMiAtIGh0dHA6Ly93d3cudmlkZW9sYW4ub3JnL3gy',
  'NjQuaHRtbCAtIG9wdGlvbnM6IGNhYmFjPTAgcmVmPTE2IGRlYmxvY2s9MTowOjAgYW5hbHlzZT0weDE6MHgxMzEgbWU9dW1oIHN1Ym1lPTEwIHBzeT0xIHBz',
  'eV9yZD0xLjAwOjAuMDAgbWl4ZWRfcmVmPTEgbWVfcmFuZ2U9MjQgY2hyb21hX21lPTEgdHJlbGxpcz0yIDh4OGRjdD0wIGNxbT0wIGRlYWR6b25lPTIxLDEx',
  'IGZhc3RfcHNraXA9MSBjaHJvbWFfcXBfb2Zmc2V0PS0yIHRocmVhZHM9MTAgbG9va2FoZWFkX3RocmVhZHM9MSBzbGljZWRfdGhyZWFkcz0wIG5yPTAgZGVj',
  'aW1hdGU9MSBpbnRlcmxhY2VkPTAgYmx1cmF5X2NvbXBhdD0wIGNvbnN0cmFpbmVkX2ludHJhPTAgYmZyYW1lcz0wIHdlaWdodHA9MCBrZXlpbnQ9MjUwIGtl',
  'eWludF9taW49MTIgc2NlbmVjdXQ9NDAgaW50cmFfcmVmcmVzaD0wIHJjX2xvb2thaGVhZD02MCByYz1jcmYgbWJ0cmVlPTEgY3JmPTM0LjAgcWNvbXA9MC42',
  'MCBxcG1pbj0wIHFwbWF4PTY5IHFwc3RlcD00IGlwX3JhdGlvPTEuNDAgYXE9MToxLjAwAIAAAAFQZYiCB3iMUAAQ944a+++++++++++++++++++uuuuuuuuu',
  'uuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuu',
  'uuuuuuuuuuuoLgcAAyBMffUGtdddddddddddddddc0LCvrQ+06euuuuuuuuuuuuuuuuuuunrrrrrrrrrrrrrrrrqC4HAAMAXHd9MGddddddddddddddddc0c',
  'KY+tCbWuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuu',
  'uuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuvAAAAKUGaHA3wFCb/+IYIQWAwSQfcCjhE/4QxCBbwKOET9n4RN4fwDkcCjgLGAAAAJkGaKgM8BQn/',
  'Aw6EfgYcIfeA58I/Xwl8KfCnwp8KfCnwp8KfCnwpAAAAKkGaOwO8BRHi/Aw6XgUQKGvCOED+fo/n4QP5+jvn4QP+Bh0sCj/Aw4CvgAAAABtBmkkA7wFHgUd4',
  'FHCJ+z8In7PwjgUd4FHAV8AAAAAlQZpZQO8BRn/Aw6EfgYcIH9/0dc/CB/P0fz8IH/Aw6EfgYcBXQAAAACVBmmmA7wFIeP8DDoR+Bhwgfz9HXPwgfz9H8/CB',
  '/wMOhH4GHAVsAAAAG0GaecDvAUuBR3gUcIn7Pwifs/COBR3gUcBWwAAAACVBmoiAO8BSn/Aw6EfgYcIH8/R1z8IH8/R/Pwgf8DDoR+BhwFZAAAAAJUGamJA7',
  'wFMf8DDoR+Bhwgfz9HXPwgfz9H8/CB/wMOhH4GHAVcAAAAAYQZqooDvAU54uxHCJ+zrCJ+z8In7EcBVwAAAAG0GauLA7wFRgYd4GHCJ+z8In7PwjgYd4GHAV',
  'UAAAACVBmsjAO8BUH/Aw6EfgYcIH8/R1z8IH8/R/Pwgf8DDoR+BhwFTAAAAAJUGa2NA7wFSeP8CjoR+BRwgfz9HXPwgfz9H8/CB/wKOhH4FHAVEAAAAbQZro',
  '4DvAVWBh3gYcIn7Pwifs/COBh3gYcBUQAAAAJUGa+PA7wFUf8DDoR+Bhwgfz9HXPwgfz9H8/CB/wMOhH4GHAU8AAAAAkQZsAHeAqz/gUdCPwKOED+fo65+ED',
  '+fo/n4QP+BR0I/Ao4CmgAAAAF0GbEB3gKw8XYjhE/Z1hE/Z+ET9iOApoAAAAGkGbIB3gK3Aw7wMOET9n4RP2fhHAw7wMOApYAAAAJEGbMB3gK0/4FHQj8Cjh',
  'A/n6OufhA/n6P5+ED/gUdCPwKOApIAAAACVBm0Ad4CuPG+Bh0I/Aw4QP5+jrn4QP5+j+fhA/4GHQj8DDgKOAAAAAGkGbUB3gK/Aw7wMOET9n4RP2fhHAw7wM',
  'OAo4AAAAJEGbYBvgK8/4FHQj8CjhA/n6OufhA/n6P5+ED/gUdCPwKOAooAAAACFBm3AZ4CwP+Bh0I/Aw4QP5+jrCJ/P0fhE/4GHT/hX4CNg=',
].join('');

/** The file as an HTTP answer. It serves byte ranges because Safari will not play a video without them. */
export function sampleVideo(range: string | undefined): { status: number; headers: Record<string, string>; body: Buffer } {
  const all = Buffer.from(BASE64, 'base64');
  const headers: Record<string, string> = { 'content-type': 'video/mp4', 'accept-ranges': 'bytes' };
  const m = /^bytes=(\d*)-(\d*)$/.exec(range ?? '');
  if (!m || (!m[1] && !m[2])) return { status: 200, headers, body: all };
  const start = m[1] ? Number(m[1]) : Math.max(0, all.length - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), all.length - 1) : all.length - 1;
  if (start > end) return { status: 416, headers: { ...headers, 'content-range': `bytes */${all.length}` }, body: Buffer.alloc(0) };
  return { status: 206, headers: { ...headers, 'content-range': `bytes ${start}-${end}/${all.length}` }, body: all.subarray(start, end + 1) };
}
