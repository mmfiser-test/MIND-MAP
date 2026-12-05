/**
 * v1.1.0 – soubory v testovací verzi:
 *  - ostrá verze testovací soubor odmítne,
 *  - testovací verze otevře ostrý soubor jen jako kopii a „Uložit“ vynutí „Uložit jako“
 *    do nového testovacího souboru (ostrý soubor nikdy nepřepíše).
 */
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  vi.stubEnv('VITE_APP_ENV', 'test'); // celý soubor běží jako testovací build
  class UserCancelled extends Error {
    constructor() {
      super('Zrušeno uživatelem.');
      this.name = 'UserCancelled';
    }
  }
  return {
    UserCancelled,
    settings: {} as Record<string, unknown>,
    pick: null as unknown as ReturnType<typeof import('vitest').vi.fn>,
    write: null as unknown as ReturnType<typeof import('vitest').vi.fn>,
    read: null as unknown as ReturnType<typeof import('vitest').vi.fn>,
    openFsa: null as unknown as ReturnType<typeof import('vitest').vi.fn>,
    download: null as unknown as ReturnType<typeof import('vitest').vi.fn>,
    key: null as unknown as CryptoKey,
  };
});

vi.mock('../src/storage/fileIO', () => ({
  UserCancelled: h.UserCancelled,
  baseName: (n: string) => n.replace(/\.txt$/i, '').replace(/\.mapa-test$/i, '').replace(/\.mapa$/i, '') || 'mapa',
  blockFileSystemAccess: () => undefined,
  isFileSystemAccessBlocked: () => false,
  isPolicyBlock: () => false,
  hasFileSystemAccess: () => true,
  ensureWritePermission: async () => true,
  openFileFsa: (...a: unknown[]) => h.openFsa(...a),
  openFileInput: vi.fn(),
  pickSaveHandle: (...a: unknown[]) => h.pick(...a),
  readHandle: (...a: unknown[]) => h.read(...a),
  shareOrDownload: vi.fn(),
  download: (...a: unknown[]) => h.download(...a),
  writeHandle: (...a: unknown[]) => h.write(...a),
}));
vi.mock('../src/app/session', () => ({
  getSettings: () => h.settings,
  updateSettings: async (p: Record<string, unknown>) => {
    Object.assign(h.settings, p);
  },
}));
vi.mock('../src/storage/persist', () => ({ flushAutosave: () => Promise.resolve() }));
vi.mock('../src/crypto/keySession', () => ({
  keyForSalt: async () => h.key,
  deriveWithPassword: vi.fn(),
  rememberKey: vi.fn(),
}));

import { encryptJson, randomBytes, serializeEnvelope, EnvelopeFormatError } from '../src/crypto/envelope';
import { IS_TEST, PRODUCTION_NAMES, TEST_NAMES } from '../src/env';
import { isTestFileName, parseMapFile, TEST_FILE_IN_PRODUCTION_MSG } from '../src/app/fileFormat';
import { openFromFile, saveToFile } from '../src/app/fileSync';
import { createEmptyDocument, createNode } from '../src/model/factory';
import { useDocStore } from '../src/store/docStore';
import { useUiStore } from '../src/store/uiStore';

const handle = (name: string) => ({ name }) as unknown as FileSystemFileHandle;

async function fileText(format: string): Promise<string> {
  const doc = createEmptyDocument('Ostrý notebook');
  const n = createNode({ id: 'P', type: 'project', title: 'Skutečný projekt' });
  const env = await encryptJson(h.key, { format, salt: randomBytes(16), iterations: 600_000 }, { ...doc, nodes: { P: n } });
  return serializeEnvelope(env);
}

function answer(value: string | null): string {
  const c = useUiStore.getState().choice;
  if (!c) throw new Error('Žádný dialog není otevřený.');
  useUiStore.getState().set({ choice: null });
  c.resolve(value);
  return c.title;
}

beforeEach(async () => {
  h.key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  h.settings = { fileName: 'mapa', fileHandle: null, fileSalt: null, fileIterations: null };
  h.pick = vi.fn(async () => handle('mapa-test.mapa-test.txt'));
  h.write = vi.fn(async () => undefined);
  h.read = vi.fn(async () => '');
  h.download = vi.fn();
  h.openFsa = vi.fn();
  useDocStore.getState().load(createEmptyDocument('Test'), { dirty: false, baseRevision: 0, resetHistory: true });
  useUiStore.getState().set({ fileOp: null, busy: null, choice: null, password: null, toasts: [] });
  vi.spyOn(console, 'debug').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterAll(() => vi.unstubAllEnvs());

describe('rozpoznání souboru', () => {
  it('tento soubor běží jako testovací build', () => {
    expect(IS_TEST).toBe(true);
  });

  it('ostrá verze testovací soubor odmítne hláškou „Tento soubor pochází z testovací verze aplikace“', async () => {
    const text = await fileText(TEST_NAMES.fileFormat);
    expect(() => parseMapFile(text, false)).toThrow(EnvelopeFormatError);
    expect(() => parseMapFile(text, false)).toThrow(/^Tento soubor pochází z testovací verze aplikace/);
    expect(TEST_FILE_IN_PRODUCTION_MSG).toMatch(/^Tento soubor pochází z testovací verze aplikace/);
  });

  it('ostrá verze ostrý soubor otevře normálně', async () => {
    expect(parseMapFile(await fileText(PRODUCTION_NAMES.fileFormat), false).productionCopy).toBe(false);
  });

  it('testovací verze ostrý soubor pozná jako kopii, testovací normálně', async () => {
    expect(parseMapFile(await fileText(PRODUCTION_NAMES.fileFormat), true).productionCopy).toBe(true);
    expect(parseMapFile(await fileText(TEST_NAMES.fileFormat), true).productionCopy).toBe(false);
  });

  it('testovací soubor se pozná podle přípony', () => {
    expect(isTestFileName('mapa.mapa-test.txt')).toBe(true);
    expect(isTestFileName('Mapa.MAPA-TEST.TXT')).toBe(true);
    expect(isTestFileName('mapa.mapa')).toBe(false);
    expect(isTestFileName('mapa.mapa.txt')).toBe(false);
  });
});

describe('ostrý soubor v testovací verzi', () => {
  it('otevře se jako kopie, nic si z něj nepamatuje a „Uložit“ vynutí „Uložit jako“ do testovacího souboru', async () => {
    const prodHandle = handle('Projekty.mapa');
    h.openFsa.mockResolvedValueOnce({ text: await fileText(PRODUCTION_NAMES.fileFormat), name: 'Projekty.mapa', handle: prodHandle });
    const p = openFromFile();
    await vi.waitFor(() => expect(useUiStore.getState().choice?.title).toBe('Otevřeno jako kopie'));
    answer('ok');
    await p;
    expect(Object.keys(useDocStore.getState().doc!.nodes)).toEqual(['P']);
    expect(h.settings.fileHandle).toBeNull(); // odkaz na ostrý soubor se nezapamatoval
    expect(h.settings.fileSalt).toBeNull();
    expect(h.settings.fileName).toBe('Projekty-test');

    // Uložit (ne „Uložit jako“) → stejně se otevře výběr nového souboru
    await saveToFile();
    expect(h.pick).toHaveBeenCalledTimes(1);
    expect(h.pick).toHaveBeenCalledWith('Projekty-test');
    expect(h.write).toHaveBeenCalledTimes(1);
    const [target, text] = h.write.mock.calls[0] as [FileSystemFileHandle, string];
    expect(target).not.toBe(prodHandle);
    expect(target.name).toBe('mapa-test.mapa-test.txt');
    expect(JSON.parse(text).format).toBe('mapa-encrypted-test');
  });

  it('testovací verze odmítne zapsat do souboru bez přípony .mapa-test.txt', async () => {
    h.pick.mockResolvedValueOnce(handle('Projekty.mapa'));
    const p = saveToFile(true);
    await vi.waitFor(() => expect(useUiStore.getState().choice).not.toBeNull());
    expect(answer('ok')).toBe('Testovací verze ukládá jen do testovacích souborů');
    await p;
    expect(h.write).not.toHaveBeenCalled();
    expect(useUiStore.getState().fileOp).toBeNull();
  });

  it('testovací verze nepřepíše zapamatovaný soubor, který obsahuje ostrá data', async () => {
    h.settings.fileHandle = handle('omyl.mapa-test.txt');
    h.read.mockResolvedValueOnce(await fileText(PRODUCTION_NAMES.fileFormat));
    const p = saveToFile();
    await vi.waitFor(() => expect(useUiStore.getState().choice).not.toBeNull());
    expect(answer('ok')).toBe('Soubor nelze přepsat');
    await p;
    expect(h.write).not.toHaveBeenCalled();
  });

  it('stažený soubor má příponu .mapa-test.txt', async () => {
    const { NAMES } = await import('../src/env');
    expect(NAMES.downloadExt).toBe('.mapa-test.txt');
  });
});
