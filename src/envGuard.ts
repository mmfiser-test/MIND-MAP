/**
 * Kontrola při startu: testovací verze nesmí nikdy sáhnout na ostrá data
 * (a ostrá verze nesmí běžet na testovací adrese). Když kontrola selže,
 * aplikace se vůbec nespustí – neotevře databázi ani nesáhne na localStorage.
 */
import { PRODUCTION_HOSTS, PRODUCTION_NAMES, TEST_HOSTS, type AppEnv, type EnvNames } from './env';

export class EnvIsolationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EnvIsolationError';
  }
}

const SHARED_FIELDS: (keyof EnvNames)[] = ['dbName', 'keyPrefix', 'fileFormat', 'vaultFormat', 'saveExt', 'downloadExt'];

/** Vrací popis problému, nebo null, když je vše v pořádku. */
export function checkEnvironment(env: AppEnv, names: EnvNames, hostname: string): string | null {
  const host = hostname.toLowerCase();
  if (env === 'test') {
    const clash = SHARED_FIELDS.filter((f) => names[f] === PRODUCTION_NAMES[f]);
    if (clash.length) return `Testovací verze by používala ostré názvy úložiště (${clash.join(', ')}).`;
    if (names.keyPrefix.length <= PRODUCTION_NAMES.keyPrefix.length || !names.keyPrefix.startsWith(PRODUCTION_NAMES.keyPrefix)) {
      // Předpona musí být delší a odlišná, aby se klíče nikdy nepřekryly s ostrými.
      return 'Testovací verze má neplatnou předponu klíčů úložiště.';
    }
    if (PRODUCTION_HOSTS.includes(host)) return 'Testovací verze běží na adrese ostré verze.';
    return null;
  }
  const differs = SHARED_FIELDS.filter((f) => names[f] !== PRODUCTION_NAMES[f]);
  if (differs.length) return `Ostrá verze má nečekané názvy úložiště (${differs.join(', ')}).`;
  if (TEST_HOSTS.includes(host)) return 'Ostrá verze běží na adrese testovací verze.';
  return null;
}

/** Poslední pojistka přímo u databáze (volá se při jejím vytvoření). */
export function assertDbAllowed(env: AppEnv, dbName: string): void {
  if (env === 'test' && dbName === PRODUCTION_NAMES.dbName) {
    throw new EnvIsolationError('Testovací verze se pokusila otevřít ostrou databázi.');
  }
}
