/**
 * v1.1.0 – ochrana dat: zálohy před aktualizací (vytvoření, rotace, obnovení,
 * stažení) a migrace, která selže, nesmí změnit data.
 * IndexedDB je nahrazená atrapou v paměti, šifrování je skutečné.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  download: null as unknown as ReturnType<typeof import('vitest').vi.fn>,
  settings: { fileName: 'mapa' } as Record<string, unknown>,
  /** Má nová verze v CHANGELOG změny pro uživatele (= oznámení)? */
  notify: true,
}));
vi.mock('../src/app/changelog', async (orig) => ({
  ...(await orig<typeof import('../src/app/changelog')>()),
  shouldNotifyUpdate: () => h.notify,
}));

vi.mock('../src/storage/db', async () => (await import('./helpers/fakeDb')).createFakeDbModule());
vi.mock('../src/storage/fileIO', async (orig) => ({
  ...(await orig<typeof import('../src/storage/fileIO')>()),
  download: (...a: unknown[]) => h.download(...a),
}));
vi.mock('../src/storage/persist', () => ({ flushAutosave: () => Promise.resolve(), startAutosave: vi.fn(), stopAutosave: vi.fn() }));

import * as dbModule from '../src/storage/db';
import type { FakeDbModule } from './helpers/fakeDb';
import { decryptJson, parseEnvelope, FILE_FORMAT, encryptJson, fromBase64, VAULT_FORMAT } from '../src/crypto/envelope';
import { keyForSalt, lockSession } from '../src/crypto/keySession';
import { createBackup, listBackups, MAX_BACKUPS, readBackup } from '../src/storage/backups';
import { createVault, unlockVault, VaultMigrationError, writeVault } from '../src/storage/vault';
import { downloadBackup, offerOriginalDownload, restoreBackup } from '../src/app/backupActions';
import { boot, dismissUpdateNotice, unlock } from '../src/app/session';
import { createEmptyDocument, createNode } from '../src/model/factory';
import { SCHEMA_VERSION, type MapDocument } from '../src/model/types';
import { useDocStore } from '../src/store/docStore';
import { useUiStore } from '../src/store/uiStore';

const fake = dbModule as unknown as FakeDbModule;
const PW = 'testheslo-zalohy';

function docWith(title: string): MapDocument {
  const d = createEmptyDocument('Notebook');
  return { ...d, nodes: { P: createNode({ id: 'P', type: 'project', title }) } };
}
const titleOf = (raw: unknown) => (raw as MapDocument).nodes.P?.title;

function answer(value: string | null): string {
  const c = useUiStore.getState().choice;
  if (!c) throw new Error('Žádný dialog není otevřený.');
  useUiStore.getState().set({ choice: null });
  c.resolve(value);
  return c.title;
}

async function decryptRecord(id: string, format = VAULT_FORMAT): Promise<unknown> {
  const rec = fake._vault.get(id)!;
  const env = parseEnvelope(rec.envelope, format);
  return decryptJson(await keyForSalt(env.salt, env.kdf.iterations), env);
}

/** Uloží do trezoru libovolná (i neplatná) data – jako by je zapsala jiná verze aplikace. */
async function putRawVault(raw: unknown): Promise<void> {
  const env = await encryptJson(await keyForSalt('AAAAAAAAAAAAAAAAAAAAAA==', 600_000), { format: VAULT_FORMAT, salt: fromBase64('AAAAAAAAAAAAAAAAAAAAAA=='), iterations: 600_000 }, raw);
  await fake.db.vault.put({ id: 'main', envelope: env });
}

beforeEach(() => {
  fake._vault.clear();
  fake._settings.clear();
  h.download = vi.fn();
  h.notify = true;
  lockSession();
  useDocStore.getState().unload();
  useUiStore.getState().set({ choice: null, password: null, busy: null, toasts: [], updatedFrom: null, phase: 'loading' });
  vi.spyOn(console, 'debug').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const ls = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => ls.get(k) ?? null,
    setItem: (k: string, v: string) => void ls.set(k, v),
    removeItem: (k: string) => void ls.delete(k),
  });
});

describe('zálohy před aktualizací', () => {
  it('bez dat se nic nezálohuje', async () => {
    expect(await createBackup('update', '1.0.1')).toBe(false);
    expect(await listBackups()).toEqual([]);
  });

  it('záloha je beze změny zkopírovaný zašifrovaný trezor s verzí a datem', async () => {
    await createVault(PW, docWith('A'));
    expect(await createBackup('update', '1.0.1', new Date('2026-12-01T10:00:00Z'))).toBe(true);
    const [b] = await listBackups();
    expect(b!.meta).toEqual({ createdAt: '2026-12-01T10:00:00.000Z', fromVersion: '1.0.1', toVersion: __APP_SEMVER__, reason: 'update' });
    expect(fake._vault.get(b!.id)!.envelope).toEqual(fake._vault.get('main')!.envelope);
    expect(titleOf(await decryptRecord(b!.id))).toBe('A');
  });

  it('drží se jen poslední 3 zálohy', async () => {
    await createVault(PW, docWith('A'));
    for (let i = 1; i <= 5; i++) await createBackup('update', `1.0.${i}`, new Date(`2026-12-0${i}T10:00:00Z`));
    const list = await listBackups();
    expect(list).toHaveLength(MAX_BACKUPS);
    expect(list.map((b) => b.meta.fromVersion)).toEqual(['1.0.5', '1.0.4', '1.0.3']);
    expect(fake._vault.has('main')).toBe(true);
  });

  it('první spuštění nové verze vytvoří zálohu a jednou oznámí aktualizaci', async () => {
    await createVault(PW, docWith('A'));
    lockSession();
    await fake.saveSettings({ lastAppVersion: '1.0.1' });
    await boot();
    expect((await listBackups()).map((b) => b.meta.fromVersion)).toEqual(['1.0.1']);
    expect(useUiStore.getState().updatedFrom).toBe('1.0.1');
    expect(fake._settings.get('lastAppVersion')).toBe(__APP_SEMVER__);
    // oznámení vydrží i obnovení stránky, dokud ho uživatel nezavře
    useUiStore.getState().set({ updatedFrom: null });
    await boot();
    expect(await listBackups()).toHaveLength(1); // stejná verze už nic nezálohuje
    expect(useUiStore.getState().updatedFrom).toBe('1.0.1');
    dismissUpdateNotice();
    await boot();
    expect(useUiStore.getState().updatedFrom).toBeNull();
  });

  it('data z verze starší než 1.1.0 (bez záznamu o verzi) se také zazálohují', async () => {
    await createVault(PW, docWith('A'));
    lockSession();
    await boot();
    const [b] = await listBackups();
    expect(b!.meta.fromVersion).toBeNull();
    expect(useUiStore.getState().updatedFrom).toBe('');
  });

  it('verze bez změn pro uživatele (značka „bez oznámení“): záloha ano, oznámení ne', async () => {
    h.notify = false;
    await createVault(PW, docWith('A'));
    lockSession();
    await fake.saveSettings({ lastAppVersion: '1.0.1' });
    await boot();
    expect(await listBackups()).toHaveLength(1);
    expect(useUiStore.getState().updatedFrom).toBeNull();
    expect(fake._settings.get('lastAppVersion')).toBe(__APP_SEMVER__);
  });

  it('nezavřené oznámení ze starší verze se po další aktualizaci neukáže', async () => {
    await createVault(PW, docWith('A'));
    lockSession();
    await fake.saveSettings({ lastAppVersion: __APP_SEMVER__ });
    localStorage.setItem('mapa-update-notice', JSON.stringify({ from: '1.0.1', to: '1.1.0' }));
    await boot();
    expect(useUiStore.getState().updatedFrom).toBeNull();
  });

  it('obnovení zálohy: porovnání, potvrzení, současný stav se zazálohuje', async () => {
    await createVault(PW, docWith('A'));
    await createBackup('update', '1.0.1', new Date('2026-12-01T10:00:00Z'));
    const [old] = await listBackups();
    await writeVault(docWith('B'));
    useDocStore.getState().load(docWith('B'), { dirty: false, baseRevision: 3, resetHistory: true });

    const p = restoreBackup(old!.id);
    await vi.waitFor(() => expect(useUiStore.getState().choice).not.toBeNull(), { timeout: 5000 });
    const c = useUiStore.getState().choice!;
    expect(c.details?.map((d) => d.label)[0]).toBe('Současná mapa');
    expect(answer('restore')).toBe('Obnovit zálohu?');
    expect(await p).toBe(true);

    expect(useDocStore.getState().doc!.nodes.P!.title).toBe('A');
    expect(useDocStore.getState().dirty).toBe(true);
    const list = await listBackups();
    const restoreBackupRec = list.find((b) => b.meta.reason === 'restore')!;
    expect(titleOf(await decryptRecord(restoreBackupRec.id))).toBe('B'); // stav před obnovením
  });

  it('zrušené obnovení nic nezmění', async () => {
    await createVault(PW, docWith('A'));
    await createBackup('update', '1.0.1');
    const [old] = await listBackups();
    useDocStore.getState().load(docWith('B'), { dirty: false, baseRevision: 0, resetHistory: true });
    const p = restoreBackup(old!.id);
    await vi.waitFor(() => expect(useUiStore.getState().choice).not.toBeNull(), { timeout: 5000 });
    answer('cancel');
    expect(await p).toBe(false);
    expect(useDocStore.getState().doc!.nodes.P!.title).toBe('B');
    expect(await listBackups()).toHaveLength(1);
  });

  it('stažení zálohy dá šifrovaný soubor mapy, který jde otevřít', async () => {
    await createVault(PW, docWith('A'));
    await createBackup('update', '1.0.1', new Date('2026-12-01T10:00:00Z'));
    const [b] = await listBackups();
    await downloadBackup(b!.id, b!.meta.createdAt);
    expect(h.download).toHaveBeenCalledTimes(1);
    const [text, name] = h.download.mock.calls[0] as [string, string];
    expect(name).toBe('mapa-zaloha-2026-12-01.mapa.txt');
    const env = parseEnvelope(text, FILE_FORMAT);
    expect(titleOf(await decryptJson(await keyForSalt(env.salt, env.kdf.iterations), env))).toBe('A');
    expect(useUiStore.getState().toasts.at(-1)?.text).toMatch(/otevře verze aplikace 1\.0\.0 a novější/);
  });

  it('neexistující záloha se nenačte', async () => {
    expect(await readBackup('main')).toBeUndefined();
    expect(await readBackup('backup:nic')).toBeUndefined();
  });
});

describe('migrace bez ztráty dat', () => {
  it('data z novější verze: trezor se nezmění a původní data jdou stáhnout', async () => {
    await createVault(PW, docWith('A'));
    const raw = { ...docWith('Z budoucnosti'), meta: { ...docWith('x').meta, schemaVersion: SCHEMA_VERSION + 1 } };
    await putRawVault(raw);
    const before = structuredClone(fake._vault.get('main'));
    lockSession();
    let err: unknown;
    try {
      await unlockVault(PW);
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(VaultMigrationError);
    expect(fake._vault.get('main')).toEqual(before);
    expect(await listBackups()).toEqual([]); // novější data se nepřevádějí, proto ani nezálohují

    const p = offerOriginalDownload(err as VaultMigrationError);
    await vi.waitFor(() => expect(useUiStore.getState().choice).not.toBeNull());
    expect(answer('download')).toBe('Data se nepodařilo načíst');
    await p;
    const [text] = h.download.mock.calls[0] as [string];
    const env = parseEnvelope(text, FILE_FORMAT);
    expect(titleOf(await decryptJson(await keyForSalt(env.salt, env.kdf.iterations), env))).toBe('Z budoucnosti');
  });

  it('selhání migrace starších dat: nejdřív záloha, data beze změny, odemknutí ohlásí chybu', async () => {
    await createVault(PW, docWith('A'));
    await putRawVault({ meta: { schemaVersion: 0 }, nodes: {}, edges: {} }); // poškozená stará data
    const before = structuredClone(fake._vault.get('main'));
    lockSession();
    const p = unlock(PW);
    await vi.waitFor(() => expect(useUiStore.getState().choice).not.toBeNull(), { timeout: 5000 });
    answer('close');
    const msg = await p;
    expect(msg).toMatch(/Data v prohlížeči zůstala beze změny/);
    expect(fake._vault.get('main')).toEqual(before);
    const backups = await listBackups();
    expect(backups.map((b) => b.meta.reason)).toEqual(['migration']);
    expect(useDocStore.getState().doc).toBeNull();
  });
});
