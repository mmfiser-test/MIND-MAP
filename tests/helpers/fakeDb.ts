/** Atrapa modulu src/storage/db (IndexedDB) v paměti – pro testy záloh a trezoru. */
import type { BackupMeta, Settings, VaultRecord } from '../../src/storage/db';

export function createFakeDbModule() {
  const vault = new Map<string, VaultRecord>();
  const settings = new Map<string, unknown>();
  const clone = <T>(v: T): T => structuredClone(v);
  const db = {
    name: 'fake',
    vault: {
      get: async (id: string) => (vault.has(id) ? clone(vault.get(id)!) : undefined),
      put: async (r: VaultRecord) => {
        vault.set(r.id, clone(r));
      },
      count: async () => vault.size,
      bulkDelete: async (ids: string[]) => ids.forEach((id) => vault.delete(id)),
      clear: async () => vault.clear(),
      where: (_field: 'id') => ({
        startsWith: (p: string) => ({
          toArray: async () => [...vault.values()].filter((r) => r.id.startsWith(p)).map(clone),
        }),
      }),
    },
    settings: {
      get: async (key: string) => (settings.has(key) ? { key, value: settings.get(key) } : undefined),
      toArray: async () => [...settings.entries()].map(([key, value]) => ({ key, value })),
      bulkPut: async (rows: { key: string; value: unknown }[]) => rows.forEach((r) => settings.set(r.key, r.value)),
      clear: async () => settings.clear(),
    },
    transaction: async (_mode: string, ...rest: unknown[]) => {
      const fn = rest.at(-1) as () => Promise<unknown>;
      return fn();
    },
  };
  const DEFAULT_SETTINGS: Settings = {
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
  return {
    _vault: vault,
    _settings: settings,
    db,
    DEFAULT_SETTINGS,
    loadSettings: async (): Promise<Settings> => {
      const s: Settings = { ...DEFAULT_SETTINGS };
      for (const [k, v] of settings) if (k in s) (s as unknown as Record<string, unknown>)[k] = v;
      return s;
    },
    saveSettings: async (patch: Partial<Settings>) => {
      for (const [k, v] of Object.entries(patch)) settings.set(k, v);
    },
    readVault: async () => db.vault.get('main'),
    hasVault: async () => vault.has('main'),
    wipeAll: async () => {
      vault.clear();
      settings.clear();
    },
  };
}

export type FakeDbModule = ReturnType<typeof createFakeDbModule>;
export type { BackupMeta };
