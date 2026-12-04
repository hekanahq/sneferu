import { describe, expect, it } from 'vitest';
import { compareSemver, isNewer, isValidVersion, parseSemver } from './semver';

describe('semver', () => {
  it('parses and rejects', () => {
    expect(parseSemver('1.2.3')).toMatchObject({ major: 1, minor: 2, patch: 3, pre: [] });
    expect(parseSemver('v0.13.0-next.2')).toMatchObject({ pre: ['next', 2] });
    expect(parseSemver('0.13.0+build.5')).toMatchObject({ patch: 0, pre: [] });
    for (const bad of ['1.2', 'latest', '', '1.2.3.4', '^1.2.3']) expect(isValidVersion(bad)).toBe(false);
    expect(() => compareSemver('x', '1.0.0')).toThrow();
  });

  it('compares numerically, not as text', () => {
    expect(compareSemver('0.9.0', '0.12.0')).toBe(-1);
    expect(compareSemver('0.12.0', '0.9.0')).toBe(1);
    expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('0.10.1', '0.10.0')).toBe(1);
  });

  it('sorts prereleases below their release and by identifier', () => {
    const order = ['0.13.0-alpha', '0.13.0-alpha.1', '0.13.0-alpha.beta', '0.13.0-beta', '0.13.0-beta.2', '0.13.0-beta.11', '0.13.0-rc.1', '0.13.0'];
    for (let i = 0; i < order.length - 1; i++) {
      const [lo, hi] = [order[i]!, order[i + 1]!];
      expect(compareSemver(lo, hi), `${lo} < ${hi}`).toBe(-1);
      expect(compareSemver(hi, lo)).toBe(1);
    }
    expect(compareSemver('0.12.0', '0.13.0-next.1')).toBe(-1);
    expect(isNewer('0.13.0-next.1', '0.12.0')).toBe(true);
    expect(isNewer('0.12.0', '0.13.0-next.1')).toBe(false);
    expect(compareSemver('0.13.0+a', '0.13.0+b')).toBe(0);
  });
});
