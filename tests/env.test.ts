/** v1.1.0 – izolace testovací verze od ostré (úložiště, klíče, formáty, adresy, service worker). */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PRODUCTION_HOSTS, PRODUCTION_NAMES, TEST_HOSTS, TEST_NAMES, namesFor, storageKey } from '../src/env';
import { assertDbAllowed, checkEnvironment, EnvIsolationError } from '../src/envGuard';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('názvy úložišť podle prostředí', () => {
  it('testovací verze nesdílí s ostrou žádný název', () => {
    for (const k of Object.keys(PRODUCTION_NAMES) as (keyof typeof PRODUCTION_NAMES)[]) {
      expect(TEST_NAMES[k], k).not.toBe(PRODUCTION_NAMES[k]);
    }
    expect(TEST_NAMES.dbName).toBe('mapa-projektu-test');
    expect(TEST_NAMES.fileFormat).toBe('mapa-encrypted-test');
    expect(TEST_NAMES.downloadExt).toBe('.mapa-test.txt');
  });

  it('ostrá verze zachovává názvy z v1.0.x (data uživatelů zůstávají dostupná)', () => {
    expect(PRODUCTION_NAMES).toEqual({
      dbName: 'mapa-projektu',
      keyPrefix: 'mapa-',
      fileFormat: 'mapa-encrypted',
      vaultFormat: 'mapa-vault',
      saveExt: '.mapa',
      downloadExt: '.mapa.txt',
    });
    expect(storageKey('theme', PRODUCTION_NAMES)).toBe('mapa-theme');
  });

  it('klíče localStorage se nepřekrývají', () => {
    const names = ['theme', 'global-lock', 'minimap', 'joystick', 'joystick-left', 'highlight-links', 'auto-detail', 'scale-nodes', 'layout-dir', 'welcome-shown'];
    const prod = names.map((n) => storageKey(n, PRODUCTION_NAMES));
    const test = names.map((n) => storageKey(n, TEST_NAMES));
    expect(prod.filter((k) => test.includes(k))).toEqual([]);
    expect(test.every((k) => k.startsWith('mapa-test-'))).toBe(true);
  });

  it('testovací build (VITE_APP_ENV=test) nepoužije ostrý název databáze ani klíčů', async () => {
    vi.stubEnv('VITE_APP_ENV', 'test');
    vi.resetModules();
    const env = await import('../src/env');
    expect(env.IS_TEST).toBe(true);
    expect(env.NAMES.dbName).toBe('mapa-projektu-test');
    expect(env.storageKey('theme')).toBe('mapa-test-theme');
    const envelope = await import('../src/crypto/envelope');
    expect(envelope.FILE_FORMAT).toBe('mapa-encrypted-test');
    expect(envelope.VAULT_FORMAT).toBe('mapa-vault-test');
    const { db } = await import('../src/storage/db');
    expect(db.name).toBe('mapa-projektu-test');
  });

  it('výchozí build je ostrý', async () => {
    vi.resetModules();
    const { db } = await import('../src/storage/db');
    expect(db.name).toBe('mapa-projektu');
  });

  it('názvy voleb nesmí začínat „test-“ (překryly by se s testovací předponou)', async () => {
    const { setPref } = await import('../src/lib/prefs');
    expect(() => setPref('test-x', '1')).toThrow();
  });
});

describe('kontrola při startu', () => {
  it('správná konfigurace projde', () => {
    expect(checkEnvironment('production', PRODUCTION_NAMES, PRODUCTION_HOSTS[0]!)).toBeNull();
    expect(checkEnvironment('test', TEST_NAMES, TEST_HOSTS[0]!)).toBeNull();
    expect(checkEnvironment('test', TEST_NAMES, 'localhost')).toBeNull();
  });

  it('testovací verze s ostrými názvy se nespustí', () => {
    expect(checkEnvironment('test', PRODUCTION_NAMES, TEST_HOSTS[0]!)).toMatch(/ostré názvy/);
    expect(checkEnvironment('test', { ...TEST_NAMES, dbName: PRODUCTION_NAMES.dbName }, 'localhost')).toMatch(/dbName/);
    expect(checkEnvironment('test', { ...TEST_NAMES, keyPrefix: 'x-' }, 'localhost')).toMatch(/předponu/);
  });

  it('testovací verze na ostré adrese se nespustí (a naopak)', () => {
    expect(checkEnvironment('test', TEST_NAMES, 'mmfiser.github.io')).toMatch(/adrese ostré verze/);
    expect(checkEnvironment('production', PRODUCTION_NAMES, 'mmfiser-test.github.io')).toMatch(/adrese testovací verze/);
    expect(checkEnvironment('production', TEST_NAMES, 'localhost')).toMatch(/nečekané názvy/);
  });

  it('testovací verze nesmí otevřít ostrou databázi', () => {
    expect(() => assertDbAllowed('test', PRODUCTION_NAMES.dbName)).toThrow(EnvIsolationError);
    expect(() => assertDbAllowed('test', TEST_NAMES.dbName)).not.toThrow();
    expect(() => assertDbAllowed('production', PRODUCTION_NAMES.dbName)).not.toThrow();
  });

  it('testovací build otevře databázi jen pod testovacím názvem', async () => {
    vi.stubEnv('VITE_APP_ENV', 'test');
    vi.resetModules();
    const { NAMES } = await import('../src/env');
    expect(NAMES).toEqual(namesFor('test'));
  });
});

describe('názvy úložišť jsou jen v env.ts', () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(f)) files.push(p);
    }
  };
  walk(join(__dirname, '..', 'src'));
  const rel = (p: string) => relative(join(__dirname, '..'), p).replace(/\\/g, '/');

  it('žádný natvrdo napsaný název databáze ani formátu mimo src/env.ts', () => {
    const bad = files
      .filter((f) => rel(f) !== 'src/env.ts')
      .filter((f) => /['"`](mapa-projektu|mapa-encrypted|mapa-vault)/.test(readFileSync(f, 'utf8')))
      .map(rel);
    expect(bad).toEqual([]);
  });

  it('localStorage / sessionStorage používá jen src/lib/prefs.ts', () => {
    const bad = files
      .filter((f) => rel(f) !== 'src/lib/prefs.ts')
      .filter((f) => /\b(localStorage|sessionStorage)\s*\.[a-zA-Z]/.test(readFileSync(f, 'utf8')))
      .map(rel);
    expect(bad).toEqual([]);
  });

  it('service worker testovací verze má vlastní mezipaměti', () => {
    const cfg = readFileSync(join(__dirname, '..', 'vite.config.ts'), 'utf8');
    expect(cfg).toMatch(/IS_TEST_BUILD\s*\?\s*\{\s*cacheId: 'mapa-test'\s*\}/);
  });
});

describe('obor service workeru', () => {
  // Prohlížeč přiřadí stránku k SW, jehož obor je prefixem URL; Workbox maže jen mezipaměti
  // obsahující vlastní obor. Ověřujeme, že se obory obou verzí nepřekrývají.
  const prodScope = 'https://mmfiser.github.io/MIND-MAP/';
  const testScope = 'https://mmfiser-test.github.io/MIND-MAP/';
  const altTestScope = 'https://mmfiser.github.io/MIND-MAP-test/'; // pro případ druhého repozitáře na stejné adrese

  it('ostrý SW nezachytí testovací URL a naopak', () => {
    for (const [a, b] of [
      [prodScope, testScope],
      [prodScope, altTestScope],
    ] as const) {
      expect(`${b}index.html`.startsWith(a)).toBe(false);
      expect(`${a}index.html`.startsWith(b)).toBe(false);
      expect(`workbox-precache-v2-${b}`.includes(a)).toBe(false);
      expect(`mapa-test-precache-v2-${a}`.includes(b)).toBe(false);
    }
  });
});
