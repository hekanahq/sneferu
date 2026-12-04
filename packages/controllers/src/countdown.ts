import { readConfig, setHidden, type Ctl } from './dom';

const pad = (n: number) => (n < 10 ? `0${n}` : String(n));

/**
 * Counts down to data-hk-config.ends once a second. A unit the markup leaves out folds into the
 * next one up (no days box: the hours run past 24). At zero it shows the ended text, or hides the
 * whole countdown when `hide` is set, and stops.
 */
export const countdown: Ctl = (el) => {
  const c = readConfig(el);
  const end = c && typeof c.ends === 'string' ? Date.parse(c.ends) : NaN;
  if (!Number.isFinite(end)) return;
  const box = (u: string) => el.querySelector<HTMLElement>(`[data-hk-unit="${u}"]`);
  const d = box('d');
  const h = box('h');
  const m = box('m');
  const s = box('s');
  const ended = el.querySelector<HTMLElement>('.sn-countdown-ended');
  let timer: ReturnType<typeof setInterval> | undefined;
  const tick = () => {
    const left = Math.max(0, Math.floor((end - Date.now()) / 1000));
    const put = (e: HTMLElement | null, size: number, unit: number) => {
      if (!e) return;
      const n = size === 0 ? Math.floor(left / unit) : Math.floor(left / unit) % size;
      e.textContent = pad(n);
    };
    // each box shows the remainder below the next box present, so a missing box folds upward
    put(d, 0, 86400);
    put(h, d ? 24 : 0, 3600);
    put(m, 60, 60);
    put(s, 60, 1);
    if (left > 0) return;
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
    if (c!.hide === true) setHidden(el, true);
    else if (ended) setHidden(ended, false);
  };
  tick();
  if (Date.now() < end) timer = setInterval(tick, 1000);
  return () => {
    if (timer !== undefined) clearInterval(timer);
  };
};
