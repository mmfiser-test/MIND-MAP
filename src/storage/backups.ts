/**
 * Zálohy před aktualizací (v1.1.0).
 *
 * Před prvním spuštěním nové verze aplikace a před každou migrací dat se
 * zkopíruje zašifrovaný záznam trezoru tak, jak je – bez dešifrování, heslo
 * není potřeba. Drží se poslední 3 kopie.
 *
 * Zálohy jsou záznamy `backup:…` ve stejné tabulce jako trezor: verze
 * databáze se nemění, takže starší verze aplikace databázi dál otevře
 * a zálohy jen ignoruje.
 */
import { db, type BackupMeta, type VaultRecord } from './db';

export const MAX_BACKUPS = 3;
const PREFIX = 'backup:';

export interface BackupInfo {
  id: string;
  meta: BackupMeta;
}

/**
 * Verze aplikace, od které jde otevřít data daného schématu.
 * PŘI ZVÝŠENÍ SCHEMA_VERSION SEM PŘIDEJTE ŘÁDEK (viz README).
 */
export const SCHEMA_INTRODUCED_IN: Record<number, string> = {
  4: '1.0.0',
};

/** Nejstarší verze aplikace, která otevře data daného schématu. */
export function minAppVersionForSchema(schema: number): string | null {
  if (schema <= 4) return '1.0.0';
  return SCHEMA_INTRODUCED_IN[schema] ?? null;
}

const isBackup = (r: VaultRecord): r is VaultRecord & { backup: BackupMeta } => r.id.startsWith(PREFIX) && !!r.backup;

/** Seznam záloh, nejnovější první. */
export async function listBackups(): Promise<BackupInfo[]> {
  const rows = await db.vault.where('id').startsWith(PREFIX).toArray();
  return rows
    .filter(isBackup)
    .map((r) => ({ id: r.id, meta: r.backup }))
    .sort((a, b) => b.meta.createdAt.localeCompare(a.meta.createdAt));
}

export async function readBackup(id: string): Promise<(VaultRecord & { backup: BackupMeta }) | undefined> {
  if (!id.startsWith(PREFIX)) return undefined;
  const r = await db.vault.get(id);
  return r && isBackup(r) ? r : undefined;
}

/**
 * Zkopíruje současný trezor jako zálohu. Vrací false, když není co zálohovat.
 * Kopie i úklid starých záloh proběhnou v jedné transakci.
 */
export async function createBackup(reason: BackupMeta['reason'], fromVersion: string | null, now = new Date()): Promise<boolean> {
  return db.transaction('rw', db.vault, async () => {
    const main = await db.vault.get('main');
    if (!main) return false;
    const createdAt = now.toISOString();
    const id = `${PREFIX}${createdAt}:${Math.random().toString(36).slice(2, 8)}`;
    await db.vault.put({
      id,
      envelope: main.envelope,
      backup: { createdAt, fromVersion, toVersion: __APP_SEMVER__, reason },
    });
    const all = (await db.vault.where('id').startsWith(PREFIX).toArray())
      .filter(isBackup)
      .sort((a, b) => b.backup.createdAt.localeCompare(a.backup.createdAt));
    const extra = all.slice(MAX_BACKUPS).map((r) => r.id);
    if (extra.length) await db.vault.bulkDelete(extra);
    return true;
  });
}
