/** v1.1.0 – přehled změn přibalený z CHANGELOG.md. */
import { describe, expect, it } from 'vitest';
import { CHANGELOG, compareVersions, parseChangelog, sectionsSince } from '../src/app/changelog';

describe('přehled změn', () => {
  it('CHANGELOG.md obsahuje sekci pro aktuální verzi aplikace (nutné pro „Co je nového“)', () => {
    expect(CHANGELOG.map((s) => s.version)).toContain(__APP_SEMVER__);
    const cur = CHANGELOG.find((s) => s.version === __APP_SEMVER__)!;
    expect(cur.lines.join('\n').length).toBeGreaterThan(50);
  });

  it('porovnání verzí', () => {
    expect(compareVersions('1.0.1', '1.1.0')).toBeLessThan(0);
    expect(compareVersions('1.10.0', '1.9.9')).toBeGreaterThan(0);
    expect(compareVersions('1.1.0-test', '1.1.0')).toBe(0);
  });

  it('po aktualizaci ukáže verze novější než předchozí, nejnovější první', () => {
    const all = parseChangelog('# Přehled\n\n## v1.2.0 – c\n- c\n\n## v1.1.0 – b\n- b\n\n## v1.0.1 – a\n- a\n');
    expect(sectionsSince('1.0.1', '1.2.0', all).map((s) => s.version)).toEqual(['1.2.0', '1.1.0']);
    expect(sectionsSince(null, '1.2.0', all).map((s) => s.version)).toEqual(['1.2.0']);
    expect(all[0]!.title).toBe('c');
    expect(all[0]!.lines).toEqual(['- c']);
  });
});
