/**
 * Prostředí aplikace (v1.1.0): ostrá verze, nebo testovací verze.
 *
 * Testovací verze se sestavuje se stejným kódem a proměnnou VITE_APP_ENV=test.
 * VŠECHNY názvy, pod kterými aplikace něco ukládá (IndexedDB, localStorage,
 * formát trezoru a souborů, přípony), jsou jen tady – nikde jinde v kódu nesmí
 * být napsané natvrdo (hlídá to test tests/env.test.ts).
 *
 * První vrstva izolace je samostatná adresa (jiný origin), druhá jsou tyto
 * odlišné názvy a kontrola při startu (envGuard.ts).
 */

export type AppEnv = 'production' | 'test';

export interface EnvNames {
  /** Název databáze IndexedDB. */
  dbName: string;
  /** Předpona klíčů v localStorage. */
  keyPrefix: string;
  /** Identifikátor formátu šifrovaného souboru. */
  fileFormat: string;
  /** Identifikátor formátu šifrovaného trezoru v IndexedDB. */
  vaultFormat: string;
  /** Přípona souboru navrhovaná při „Uložit jako“ (notebook). */
  saveExt: string;
  /** Přípona staženého / sdíleného souboru. */
  downloadExt: string;
}

export const PRODUCTION_NAMES: EnvNames = Object.freeze({
  dbName: 'mapa-projektu',
  keyPrefix: 'mapa-',
  fileFormat: 'mapa-encrypted',
  vaultFormat: 'mapa-vault',
  saveExt: '.mapa',
  downloadExt: '.mapa.txt',
});

export const TEST_NAMES: EnvNames = Object.freeze({
  dbName: 'mapa-projektu-test',
  keyPrefix: 'mapa-test-',
  fileFormat: 'mapa-encrypted-test',
  vaultFormat: 'mapa-vault-test',
  saveExt: '.mapa-test.txt',
  downloadExt: '.mapa-test.txt',
});

/** Adresy (hostname), na kterých smí běžet jednotlivá prostředí. Localhost smí obě. */
export const PRODUCTION_HOSTS = ['mmfiser.github.io'];
export const TEST_HOSTS = ['mmfiser-test.github.io'];

export function namesFor(env: AppEnv): EnvNames {
  return env === 'test' ? TEST_NAMES : PRODUCTION_NAMES;
}

export function envFromValue(v: unknown): AppEnv {
  return v === 'test' ? 'test' : 'production';
}

export const APP_ENV: AppEnv = envFromValue(import.meta.env.VITE_APP_ENV);
export const IS_TEST = APP_ENV === 'test';
export const NAMES: EnvNames = namesFor(APP_ENV);

/** Klíč v localStorage pro dané prostředí (např. „theme“ → „mapa-theme“ / „mapa-test-theme“). */
export function storageKey(name: string, names: EnvNames = NAMES): string {
  return names.keyPrefix + name;
}

/** Verze pro zobrazení: „1.1.0“, v testu „1.1.0-test“. */
export const DISPLAY_VERSION = IS_TEST ? `${__APP_SEMVER__}-test` : __APP_SEMVER__;
