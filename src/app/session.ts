/**
 * Životní cyklus aplikace: první spuštění, odemknutí, zamčení, nastavení.
 */
import { lockSession } from '../crypto/keySession';
import { notifyDateConflicts, notifyMigrationReport } from './dateCheck';
import { maybeShowWelcome } from '../components/dialogs/HelpDialogs';
import { DecryptError, EnvelopeFormatError } from '../crypto/envelope';
import { createEmptyDocument } from '../model/factory';
import { MigrationError } from '../model/migrations';
import type { MapDocument } from '../model/types';
import { DEFAULT_SETTINGS, hasVault, loadSettings, saveSettings, wipeAll, type Settings } from '../storage/db';
import { startAutosave, stopAutosave } from '../storage/persist';
import { VaultMigrationError, closeVault, createVault, unlockVault } from '../storage/vault';
import { createBackup } from '../storage/backups';
import { debugLog } from '../lib/async';
import { offerOriginalDownload } from './backupActions';
import { shouldNotifyUpdate } from './changelog';
import { getPref, removePref, setPref } from '../lib/prefs';
import { useDocStore } from '../store/docStore';
import { useUiStore, type PersistStatus } from '../store/uiStore';

let settings: Settings = { ...DEFAULT_SETTINGS };

export function getSettings(): Settings {
  return settings;
}

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  settings = { ...settings, ...patch };
  try {
    await saveSettings(patch);
  } catch (e) {
    console.error('Nastavení se nepodařilo uložit', e);
  }
}

/** Načte nastavení a zjistí, zda jde o první spuštění. */
export async function boot(): Promise<void> {
  const ui = useUiStore.getState();
  try {
    settings = await loadSettings();
    const exists = await hasVault();
    if (exists && settings.lastAppVersion !== __APP_SEMVER__) await noteAppUpdate(settings.lastAppVersion);
    if (exists) ui.set({ updatedFrom: pendingUpdateNotice() });
    ui.set({
      phase: exists ? 'locked' : 'setup',
      gridVisible: settings.gridVisible,
      sidebarOpen: settings.sidebarOpen && !window.matchMedia('(max-width: 767px)').matches,
      fileName: settings.fileName,
    });
  } catch (e) {
    console.error(e);
    ui.set({ phase: 'setup' });
    ui.toast('Úložiště prohlížeče (IndexedDB) není dostupné. Data se neuloží.', 'error');
  }
  void checkPersistence();
}

/**
 * První spuštění nové verze aplikace: nejdřív zašifrovaná záloha současných dat
 * (bez dešifrování), pak jednorázové oznámení o aktualizaci. Když se záloha
 * nepovede, verze se nezapíše – při dalším spuštění se to zkusí znovu.
 */
async function noteAppUpdate(previous: string): Promise<void> {
  try {
    await createBackup('update', previous || null);
  } catch (e) {
    debugLog('záloha před aktualizací: chyba', e instanceof Error ? e.name : typeof e);
    console.error(e);
    return;
  }
  debugLog('záloha před aktualizací: hotovo', previous || '(starší verze)', '→', __APP_SEMVER__);
  // Oznámení se pamatuje, dokud ho uživatel nezavře (stránka se po aktualizaci může ještě jednou obnovit).
  if (shouldNotifyUpdate(previous || null, __APP_SEMVER__)) {
    setPref(UPDATE_NOTICE_KEY, JSON.stringify({ from: previous, to: __APP_SEMVER__ }));
  } else {
    debugLog('aktualizace bez oznámení (interní verze)');
  }
  await updateSettings({ lastAppVersion: __APP_SEMVER__ });
}

const UPDATE_NOTICE_KEY = 'update-notice';

/** Čekající oznámení „Aplikace byla aktualizována“ (jen pro aktuální verzi). */
function pendingUpdateNotice(): string | null {
  try {
    const v = JSON.parse(getPref(UPDATE_NOTICE_KEY) ?? 'null') as { from?: unknown; to?: unknown } | null;
    if (v && v.to === __APP_SEMVER__ && typeof v.from === 'string') return v.from;
  } catch {
    /* poškozená hodnota */
  }
  return null;
}

/** Uživatel oznámení zavřel nebo si přečetl přehled změn – už ho neukazovat. */
export function dismissUpdateNotice(): void {
  removePref(UPDATE_NOTICE_KEY);
  useUiStore.getState().set({ updatedFrom: null });
}

/** Požádá prohlížeč o trvalé úložiště (data nesmaže při nedostatku místa). */
export async function checkPersistence(request = true): Promise<PersistStatus> {
  let status: PersistStatus = 'unsupported';
  try {
    if (navigator.storage?.persisted) {
      let granted = await navigator.storage.persisted();
      if (!granted && request && navigator.storage.persist) granted = await navigator.storage.persist();
      status = granted ? 'granted' : 'denied';
    }
  } catch {
    status = 'unsupported';
  }
  useUiStore.getState().set({ persistStatus: status });
  return status;
}

function enterReady(doc: MapDocument): void {
  const ds = useDocStore.getState();
  ds.setDeviceName(settings.deviceName);
  ds.load(doc, { dirty: settings.dirty, baseRevision: settings.baseRevision, resetHistory: true });
  startAutosave();
  useUiStore.getState().set({ phase: 'ready', selectedId: null, detailOpen: false });
  notifyMigrationReport(doc);
  notifyDateConflicts(doc);
}

/** První spuštění: název zařízení + nové heslo. */
export async function setupNew(deviceName: string, password: string): Promise<void> {
  await updateSettings({ ...DEFAULT_SETTINGS, deviceName, gridVisible: settings.gridVisible, lastAppVersion: __APP_SEMVER__ });
  const doc = createEmptyDocument(deviceName);
  await createVault(password, doc);
  enterReady(doc);
  maybeShowWelcome();
}

/** Odemknutí. Vrací českou chybovou hlášku, nebo null při úspěchu. */
export async function unlock(password: string): Promise<string | null> {
  try {
    const doc = await unlockVault(password);
    settings = await loadSettings(); // dirty/baseRevision mohl mezitím zapsat autosave
    enterReady(doc);
    return null;
  } catch (e) {
    if (e instanceof VaultMigrationError) {
      // Data v prohlížeči se nezměnila; nabídni stažení původních dat (klíč je ještě v paměti).
      await offerOriginalDownload(e);
      lockSession();
      return `${e.message} Data v prohlížeči zůstala beze změny.`;
    }
    lockSession();
    if (e instanceof DecryptError) return 'Nesprávné heslo.';
    if (e instanceof EnvelopeFormatError || e instanceof MigrationError) return e.message;
    console.error(e);
    return 'Data v prohlížeči se nepodařilo načíst.';
  }
}

export async function lock(): Promise<void> {
  await stopAutosave();
  lockSession();
  closeVault();
  useDocStore.getState().unload();
  useUiStore.getState().set({
    phase: 'locked',
    selectedId: null,
    detailOpen: false,
    notesFor: null,
    contextMenu: null,
    picker: null,
    settingsOpen: false,
    filter: null,
    filterOpen: false,
    searchQuery: '',
    searchOpen: false,
    searchPick: null,
    bellOpen: false,
  });
}

/** Zapomenuté heslo: smaže lokální data a vrátí se k prvnímu spuštění. */
export async function wipeLocalData(): Promise<void> {
  await stopAutosave();
  lockSession();
  closeVault();
  useDocStore.getState().unload();
  await wipeAll();
  settings = { ...DEFAULT_SETTINGS };
  useUiStore.getState().set({ phase: 'setup' });
}

export async function setDeviceName(name: string): Promise<void> {
  await updateSettings({ deviceName: name });
  useDocStore.getState().setDeviceName(name);
}
