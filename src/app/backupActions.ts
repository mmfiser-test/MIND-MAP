/**
 * Zálohy před aktualizací – akce z „⋯“ → O aplikaci (v1.1.0) a stažení
 * původních dat, když migrace dat v prohlížeči selže.
 */
import { DecryptError, FILE_FORMAT, encryptJson, fromBase64, serializeEnvelope } from '../crypto/envelope';
import { keyForSalt } from '../crypto/keySession';
import { NAMES } from '../env';
import { debugLog } from '../lib/async';
import { MigrationError, migrateDocument } from '../model/migrations';
import type { MapDocument } from '../model/types';
import { createBackup, minAppVersionForSchema, readBackup } from '../storage/backups';
import { download } from '../storage/fileIO';
import { flushAutosave } from '../storage/persist';
import { rawSchemaVersion, type VaultMigrationError } from '../storage/vault';
import { useDocStore } from '../store/docStore';
import { choose, toast, useUiStore } from '../store/uiStore';
import { decryptFileEnvelope, showError, versionRows } from './fileSync';
import { getSettings } from './session';

const ymd = (d: Date) => d.toISOString().slice(0, 10);

const fmt = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'medium', timeStyle: 'short' });
export function formatBackupDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : fmt.format(d);
}

/** Zašifruje data jako soubor (stejná sůl a heslo jako zdroj) a stáhne ho. */
async function downloadRaw(raw: unknown, salt: string, iterations: number, name: string): Promise<void> {
  const key = await keyForSalt(salt, iterations);
  const env = await encryptJson(key, { format: FILE_FORMAT, salt: fromBase64(salt), iterations }, raw);
  download(serializeEnvelope(env), name);
}

function openableNote(raw: unknown): string {
  const schema = rawSchemaVersion(raw);
  const min = schema === null ? null : minAppVersionForSchema(schema);
  return min ? `Soubor otevře verze aplikace ${min} a novější.` : 'Soubor otevře jen verze aplikace, která data uložila, nebo novější.';
}

/** Dešifruje zálohu (heslem sezení, případně se zeptá). null = zrušeno. */
async function decryptBackup(id: string): Promise<{ raw: unknown; salt: string; iterations: number } | null> {
  const rec = await readBackup(id);
  if (!rec) {
    await showError('Záloha nenalezena', 'Záloha už neexistuje.');
    return null;
  }
  useUiStore.getState().set({ busy: 'Dešifruji zálohu…' });
  try {
    const raw = await decryptFileEnvelope(rec.envelope, {
      title: 'Heslo k záloze',
      message: 'Zálohu nejde odemknout současným heslem. Zadejte heslo, které platilo v době zálohy.',
      confirmLabel: 'Odemknout zálohu',
    });
    if (raw === null) return null;
    return { raw, salt: rec.envelope.salt, iterations: rec.envelope.kdf.iterations };
  } finally {
    useUiStore.getState().set({ busy: null });
  }
}

/** „Stáhnout jako soubor“ – šifrovaný soubor mapy ze zálohy. */
export async function downloadBackup(id: string, createdAt: string): Promise<void> {
  try {
    const d = await decryptBackup(id);
    if (!d) return;
    const name = `${getSettings().fileName || 'mapa'}-zaloha-${ymd(new Date(createdAt))}${NAMES.downloadExt}`;
    await downloadRaw(d.raw, d.salt, d.iterations, name);
    debugLog('záloha: stažena');
    toast(`Záloha je ve Stažených souborech („${name}“). ${openableNote(d.raw)}`, 'success');
  } catch (e) {
    console.error(e);
    await showError('Zálohu nelze stáhnout', e instanceof DecryptError ? e.message : 'Zálohu se nepodařilo načíst.');
  }
}

/** „Obnovit“ – s porovnáním verzí a potvrzením. Současný stav se předtím zazálohuje. */
export async function restoreBackup(id: string): Promise<boolean> {
  const current = useDocStore.getState().doc;
  if (!current) return false;
  let backupDoc: MapDocument;
  try {
    const d = await decryptBackup(id);
    if (!d) return false;
    backupDoc = migrateDocument(d.raw);
  } catch (e) {
    console.error(e);
    await showError(
      'Zálohu nelze obnovit',
      e instanceof MigrationError || e instanceof DecryptError
        ? `${e.message} Současná data zůstala beze změny.`
        : 'Zálohu se nepodařilo načíst. Současná data zůstala beze změny.',
    );
    return false;
  }
  const rec = await readBackup(id);
  const r = await choose({
    title: 'Obnovit zálohu?',
    message:
      'Současná mapa v prohlížeči bude nahrazena zálohou. Současný stav se předtím uloží jako další záloha, takže se k němu můžete vrátit.',
    details: [
      { label: 'Současná mapa', rows: versionRows(current, [['Verze aplikace', __APP_SEMVER__]]) },
      {
        label: `Záloha z ${rec ? formatBackupDate(rec.backup.createdAt) : '—'}`,
        rows: versionRows(backupDoc, [['Verze aplikace', rec?.backup.fromVersion ?? 'starší než 1.1.0']]),
      },
    ],
    options: [
      { value: 'cancel', label: 'Zrušit' },
      { value: 'restore', label: 'Obnovit zálohu', variant: 'danger' },
    ],
  });
  if (r !== 'restore') return false;
  try {
    await flushAutosave();
    await createBackup('restore', __APP_SEMVER__);
  } catch (e) {
    console.error(e);
    await showError('Zálohu nelze obnovit', 'Současný stav se nepodařilo zazálohovat, proto se nic nezměnilo.');
    return false;
  }
  const ds = useDocStore.getState();
  ds.load(backupDoc, { dirty: true, baseRevision: ds.baseRevision, resetHistory: true });
  useUiStore.getState().set({ selectedId: null, detailOpen: false });
  useUiStore.getState().fitAll();
  await flushAutosave();
  debugLog('záloha: obnovena');
  toast('Záloha obnovena. Uložte mapu do souboru.', 'success');
  return true;
}

/**
 * Migrace dat v prohlížeči selhala: data zůstávají beze změny,
 * nabídne jejich stažení jako šifrovaného souboru.
 */
export async function offerOriginalDownload(e: VaultMigrationError): Promise<void> {
  const r = await choose({
    title: 'Data se nepodařilo načíst',
    message:
      `${e.message} Data v prohlížeči zůstala beze změny. Můžete si je stáhnout jako šifrovaný soubor (stejné heslo) ` +
      'a otevřít ho ve verzi aplikace, která ho podporuje.',
    options: [
      { value: 'close', label: 'Zavřít' },
      { value: 'download', label: 'Stáhnout původní data jako soubor', variant: 'primary' },
    ],
  });
  if (r !== 'download') return;
  try {
    const name = `mapa-puvodni-data-${ymd(new Date())}${NAMES.downloadExt}`;
    await downloadRaw(e.raw, e.salt, e.iterations, name);
    toast(`Původní data jsou ve Stažených souborech („${name}“).`, 'success');
  } catch (err) {
    console.error(err);
    toast('Původní data se nepodařilo stáhnout.', 'error');
  }
}
