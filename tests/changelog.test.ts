/** v1.1.0 – přehled změn přibalený z CHANGELOG.md; v1.1.1 – značky „bez oznámení“ a interní části. */
import { describe, expect, it } from 'vitest';
import { CHANGELOG, compareVersions, parseChangelog, sectionsSince, shouldNotifyUpdate } from '../src/app/changelog';

describe('přehled změn', () => {
  it('CHANGELOG.md obsahuje sekci pro aktuální verzi aplikace', () => {
    expect(CHANGELOG.map((s) => s.version)).toContain(__APP_SEMVER__);
  });

  it('v1.1.0 a v1.1.1 uživatelům nic neoznamují a testovací verzi v „Co je nového“ nezmiňují', () => {
    expect(shouldNotifyUpdate('1.0.1', '1.1.1')).toBe(false);
    expect(shouldNotifyUpdate(null, '1.1.0')).toBe(false);
    expect(shouldNotifyUpdate('1.1.0', '1.1.1')).toBe(false);
    const text = CHANGELOG.flatMap((s) => s.lines).join('\n');
    expect(text).not.toMatch(/[Tt]estovací verz/);
    expect(text).not.toMatch(/Pro správce|<!--/);
    expect(CHANGELOG.find((s) => s.version === '1.1.0')!.lines.join('\n')).toMatch(/Zálohy před aktualizací/);
  });

  it('značky: bez oznámení a interní části', () => {
    const all = parseChangelog(
      '## v2.0.0 – nové\n- pro uživatele\n<!-- interní -->\n- tajné\n<!-- /interní -->\n\n## v1.9.0 – tech\n<!-- bez oznámení -->\n<!-- interní -->\n- jen správce\n<!-- /interní -->\n',
    );
    expect(all[0]!.lines).toEqual(['- pro uživatele']);
    expect(all[0]!.notify).toBe(true);
    expect(all[1]!.notify).toBe(false);
    expect(all[1]!.lines).toEqual([]);
    expect(shouldNotifyUpdate('1.8.0', '1.9.0', all)).toBe(false);
    expect(shouldNotifyUpdate('1.8.0', '2.0.0', all)).toBe(true);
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
