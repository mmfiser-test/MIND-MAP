/**
 * Šifrovaná lokální kopie: celý MapDocument jako jeden záznam v IndexedDB.
 * Sůl trezoru je v hlavičce záznamu; klíč se odvodí jednou při odemčení.
 */
import {
  KDF_ITERATIONS,
  VAULT_FORMAT,
  decryptJson,
  encryptJson,
  fromBase64,
  parseEnvelope,
  randomBytes,
  toBase64,
} from '../crypto/envelope';
import { keyForSalt, startSession } from '../crypto/keySession';
import { MigrationError, migrateDocument } from '../model/migrations';
import { SCHEMA_VERSION } from '../model/types';
import { createBackup } from './backups';
import type { MapDocument } from '../model/types';
import { db, readVault } from './db';

let vaultSalt: string | null = null;
let vaultIterations = KDF_ITERATIONS;

/** První spuštění: nastaví heslo a uloží prázdný (nebo zadaný) dokument. */
export async function createVault(password: string, doc: MapDocument): Promise<void> {
  await startSession(password);
  vaultSalt = toBase64(randomBytes(16));
  vaultIterations = KDF_ITERATIONS;
  await writeVault(doc);
}

/**
 * Odemknutí: odvodí klíč a dešifruje dokument.
 * Vyhodí DecryptError při špatném hesle.
 */
export async function unlockVault(password: string): Promise<MapDocument> {
  const rec = await readVault();
  if (!rec) throw new Error('Lokální data nenalezena.');
  const env = parseEnvelope(rec.envelope, VAULT_FORMAT);
  await startSession(password);
  const key = await keyForSalt(env.salt, env.kdf.iterations);
  const raw = await decryptJson(key, env);
  vaultSalt = env.salt;
  vaultIterations = env.kdf.iterations;
  const schema = rawSchemaVersion(raw);
  if (schema !== null && schema < SCHEMA_VERSION) {
    // Před migrací záloha původního (zašifrovaného) stavu.
    const last = (await db.settings.get('lastAppVersion'))?.value;
    await createBackup('migration', typeof last === 'string' && last ? last : null);
  }
  try {
    return migrateDocument(raw);
  } catch (e) {
    if (!(e instanceof MigrationError)) throw e;
    // Data zůstávají beze změny – volající nabídne stažení původních dat.
    vaultSalt = null;
    throw new VaultMigrationError(e, raw, env.salt, env.kdf.iterations);
  }
}

/** Schéma dešifrovaného dokumentu (null = neznámé). */
export function rawSchemaVersion(raw: unknown): number | null {
  const meta = (raw as { meta?: { schemaVersion?: unknown } } | null)?.meta;
  const v = Number(meta?.schemaVersion);
  return Number.isFinite(v) ? v : null;
}

/** Migrace dat v prohlížeči selhala. Nese původní dešifrovaná data pro stažení. */
export class VaultMigrationError extends Error {
  readonly migration: MigrationError;
  readonly raw: unknown;
  readonly salt: string;
  readonly iterations: number;
  constructor(cause: MigrationError, raw: unknown, salt: string, iterations: number) {
    super(cause.message);
    this.name = 'VaultMigrationError';
    this.migration = cause;
    this.raw = raw;
    this.salt = salt;
    this.iterations = iterations;
  }
}

/** Zašifruje a uloží dokument (nový IV při každém zápisu). */
export async function writeVault(doc: MapDocument): Promise<void> {
  if (!vaultSalt) throw new Error('Trezor není odemčený.');
  const key = await keyForSalt(vaultSalt, vaultIterations);
  const envelope = await encryptJson(
    key,
    { format: VAULT_FORMAT, salt: fromBase64(vaultSalt), iterations: vaultIterations },
    doc,
  );
  await db.vault.put({ id: 'main', envelope });
}

export function closeVault(): void {
  vaultSalt = null;
}
