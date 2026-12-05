/**
 * IndexedDB (Dexie).
 *  - `vault`: jediný záznam s celým MapDocument zašifrovaným AES-GCM.
 *  - `settings`: nešifrovaná nastavení (název zařízení, viewport, stav souboru…).
 * Uživatelská data se nikdy neukládají nešifrovaně.
 */
import Dexie, { type Table } from 'dexie';
import type { Envelope } from '../crypto/envelope';
import { APP_ENV, NAMES } from '../env';
import { assertDbAllowed } from '../envGuard';

/** Údaje o záloze před aktualizací (nešifrované – žádná uživatelská data). */
export interface BackupMeta {
  /** ISO datum vytvoření. */
  createdAt: string;
  /** Verze aplikace, která data naposledy používala (null = neznámá, starší než 1.1.0). */
  fromVersion: string | null;
  /** Verze aplikace, která zálohu vytvořila. */
  toVersion: string;
  reason: 'update' | 'migration' | 'restore';
}

/**
 * Záznam trezoru. `main` = pracovní kopie; `backup:<čas>` = zálohy před
 * aktualizací (v1.1.0). Zálohy jsou ve stejné tabulce záměrně: nemění se tím
 * verze databáze, takže na starší verzi aplikace se dá kdykoli vrátit
 * (ta zálohy jen ignoruje).
 */
export interface VaultRecord {
  id: string;
  envelope: Envelope;
  backup?: BackupMeta;
}

export interface SettingRecord {
  key: string;
  value: unknown;
}

class MapaDB extends Dexie {
  vault!: Table<VaultRecord, string>;
  settings!: Table<SettingRecord, string>;

  constructor() {
    assertDbAllowed(APP_ENV, NAMES.dbName);
    super(NAMES.dbName);
    this.version(1).stores({
      vault: 'id',
      settings: 'key',
    });
  }
}

export const db = new MapaDB();

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

/** Nešifrovaná nastavení a stav synchronizace se souborem. */
export interface Settings {
  deviceName: string;
  gridVisible: boolean;
  sidebarOpen: boolean;
  viewport: Viewport | null;
  /** Revize souboru, ze které vychází pracovní kopie. */
  baseRevision: number;
  /** Pracovní kopie má změny neuložené do souboru. */
  dirty: boolean;
  /** Název souboru bez přípony. */
  fileName: string;
  /** Sůl naposledy otevřeného/uloženého souboru (base64). */
  fileSalt: string | null;
  fileIterations: number | null;
  /** FileSystemFileHandle (jen notebook s File System Access API). */
  fileHandle: FileSystemFileHandle | null;
  /** Verze aplikace, která data naposledy spustila (v1.1.0+; prázdné = starší verze). */
  lastAppVersion: string;
}

export const DEFAULT_SETTINGS: Settings = {
  deviceName: '',
  gridVisible: true,
  sidebarOpen: true,
  viewport: null,
  baseRevision: 0,
  dirty: false,
  fileName: 'mapa',
  fileSalt: null,
  fileIterations: null,
  fileHandle: null,
  lastAppVersion: '',
};

export async function loadSettings(): Promise<Settings> {
  const rows = await db.settings.toArray();
  const s: Settings = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (r.key in DEFAULT_SETTINGS) (s as unknown as Record<string, unknown>)[r.key] = r.value;
  }
  return s;
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  await db.settings.bulkPut(Object.entries(patch).map(([key, value]) => ({ key, value })));
}

export async function readVault(): Promise<VaultRecord | undefined> {
  return db.vault.get('main');
}

export async function hasVault(): Promise<boolean> {
  return (await db.vault.get('main')) !== undefined;
}

/** Smaže všechna lokální data (zapomenuté heslo). */
export async function wipeAll(): Promise<void> {
  await db.transaction('rw', db.vault, db.settings, async () => {
    await db.vault.clear();
    await db.settings.clear();
  });
}
