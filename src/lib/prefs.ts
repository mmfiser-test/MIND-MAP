/**
 * Drobné volby v localStorage (motiv, přepínače…). Jediné místo, které na
 * localStorage sahá – klíče dostávají předponu podle prostředí (env.ts).
 */
import { storageKey } from '../env';

/** Název volby nesmí začínat „test-“ – překryl by se s testovací předponou. */
function key(name: string): string {
  if (name.startsWith('test-')) throw new Error(`Neplatný název volby: ${name}`);
  return storageKey(name);
}

export function getPref(name: string): string | null {
  const k = key(name);
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}

export function setPref(name: string, value: string): void {
  const k = key(name);
  try {
    localStorage.setItem(k, value);
  } catch {
    /* localStorage nedostupný – nevadí */
  }
}

export function removePref(name: string): void {
  const k = key(name);
  try {
    localStorage.removeItem(k);
  } catch {
    /* nevadí */
  }
}

export function readFlag(name: string, fallback: boolean): boolean {
  const v = getPref(name);
  if (v === '1') return true;
  if (v === '0') return false;
  return fallback;
}

export function writeFlag(name: string, value: boolean): void {
  setPref(name, value ? '1' : '0');
}
