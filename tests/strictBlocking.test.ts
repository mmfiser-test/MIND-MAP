/** v1.3.0 – blokovaný úkol nelze označit jako hotový (pravidlo canComplete a všechny cesty). */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  canComplete,
  doneButBlocked,
  doneButBlockedText,
  newlyDoneButBlocked,
  notCompletedText,
} from '../src/model/blocking';
import { setStatusMany } from '../src/model/bulk';
import { createEmptyDocument, createNode } from '../src/model/factory';
import { setStatus } from '../src/model/hierarchy';
import { addLink, removeLink } from '../src/model/links';
import { migrateDocument } from '../src/model/migrations';
import { restoreBatch, trashBranch } from '../src/model/trash';
import type { DocData, MapNode, OpResult } from '../src/model/types';

const TODAY = '2026-12-07';
let t = 0;
const node = (id: string, type: MapNode['type'] = 'task', extra: Partial<MapNode> = {}): MapNode => ({
  ...createNode({ id, type, title: id, createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, t++)).toISOString() }),
  ...extra,
});
function unwrap(r: OpResult): DocData {
  if (!r.ok) throw new Error(r.reason);
  return r.data;
}
/** Dokument s uzly a závislostmi „A blokuje B“. */
function doc(nodes: MapNode[], deps: [string, string][] = []): DocData {
  let d: DocData = { nodes: Object.fromEntries(nodes.map((n) => [n.id, n])), edges: {} };
  for (const [s, tg] of deps) d = unwrap(addLink(d, 'dependency', s, tg));
  return d;
}

describe('canComplete', () => {
  it('bez závislostí lze dokončit', () => {
    expect(canComplete(doc([node('T')]), 'T', TODAY)).toEqual({ ok: true });
  });

  it('nedokončený blokující úkol → nelze, s důvodem a seznamem', () => {
    const r = canComplete(doc([node('A'), node('T')], [['A', 'T']]), 'T', TODAY);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toBe('Nelze dokončit – čeká na: „A“.');
    expect(r.blockers.map((b) => b.id)).toEqual(['A']);
  });

  it('hotový nebo zrušený blokující úkol už neblokuje', () => {
    expect(canComplete(doc([node('A', 'task', { status: 'done' }), node('T')], [['A', 'T']]), 'T', TODAY).ok).toBe(true);
    expect(canComplete(doc([node('A', 'task', { status: 'cancelled' }), node('T')], [['A', 'T']]), 'T', TODAY).ok).toBe(true);
  });

  it('blokující úkol v koši se nepočítá (a po obnovení zase ano)', () => {
    let d = doc([node('A'), node('T')], [['A', 'T']]);
    d = unwrap(trashBranch(d, 'A', { batchId: 'k' }));
    expect(canComplete(d, 'T', TODAY).ok).toBe(true);
    const r = restoreBatch(d, 'k');
    if ('error' in r) throw new Error(r.error);
    expect(canComplete(r.data, 'T', TODAY).ok).toBe(false);
  });

  it('milník blokuje před svým datem, v den data už ne (přepočet o půlnoci = nové „dnes“)', () => {
    const d = doc([node('M', 'milestone', { dueDate: '2026-12-08' }), node('T')], [['M', 'T']]);
    expect(canComplete(d, 'T', '2026-12-07').ok).toBe(false);
    expect(canComplete(d, 'T', '2026-12-08').ok).toBe(true);
    expect(canComplete(d, 'T', '2026-12-09').ok).toBe(true);
  });

  it('milník bez data neblokuje', () => {
    const d = doc([node('M', 'milestone'), node('T')], [['M', 'T']]);
    expect(canComplete(d, 'T', TODAY).ok).toBe(true);
  });

  it('více blokujících: všechny v důvodu, seřazené podle názvu', () => {
    const d = doc([node('Zeta'), node('Alfa'), node('Hotový', 'task', { status: 'done' }), node('T')], [
      ['Zeta', 'T'],
      ['Alfa', 'T'],
      ['Hotový', 'T'],
    ]);
    const r = canComplete(d, 'T', TODAY);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('Nelze dokončit – čeká na: „Alfa“, „Zeta“.');
  });

  it('milník jako blokovaný se pravidlem neřídí', () => {
    const d = doc([node('A'), node('M', 'milestone')], [['A', 'M']]);
    expect(canComplete(d, 'M', TODAY).ok).toBe(true);
  });

  it('jakmile se blokující dokončí, zruší nebo se závislost odstraní, jde dokončit', () => {
    let d = doc([node('A'), node('T')], [['A', 'T']]);
    expect(canComplete(d, 'T', TODAY).ok).toBe(false);
    const done = unwrap(setStatus(d, 'A', 'done', TODAY));
    expect(canComplete(done, 'T', TODAY).ok).toBe(true);
    const cancelled = unwrap(setStatus(d, 'A', 'cancelled', TODAY));
    expect(canComplete(cancelled, 'T', TODAY).ok).toBe(true);
    const edgeId = Object.keys(d.edges)[0]!;
    d = unwrap(removeLink(d, edgeId));
    expect(canComplete(d, 'T', TODAY).ok).toBe(true);
  });
});

describe('setStatus (model) – jediné místo pravidla', () => {
  const d = () => doc([node('A'), node('T')], [['A', 'T']]);

  it('Hotovo u blokovaného úkolu odmítne s důvodem, data se nezmění', () => {
    const r = setStatus(d(), 'T', 'done', TODAY);
    expect(r).toEqual({ ok: false, reason: 'Nelze dokončit – čeká na: „A“.' });
  });

  it('ostatní stavy včetně Zrušeno jsou povolené', () => {
    for (const s of ['in_progress', 'waiting', 'blocked', 'cancelled', 'new'] as const) {
      expect(unwrap(setStatus(d(), 'T', s, TODAY)).nodes.T!.status).toBe(s);
    }
  });

  it('i projekt s blokující závislostí nejde dokončit', () => {
    const p = doc([node('A'), node('P', 'project')], [['A', 'P']]);
    expect(setStatus(p, 'P', 'done', TODAY).ok).toBe(false);
  });

  it('znovu otevření blokujícího úkolu je povolené', () => {
    const x = doc([node('A', 'task', { status: 'done' }), node('T', 'task', { status: 'done' })], [['A', 'T']]);
    const r = unwrap(setStatus(x, 'A', 'in_progress', TODAY));
    expect(r.nodes.A!.status).toBe('in_progress');
    expect(r.nodes.T!.status).toBe('done'); // dokončený úkol se nemění
    expect(newlyDoneButBlocked(x, r, TODAY).map((n) => n.id)).toEqual(['T']);
  });
});

describe('hromadné dokončení se smíšeným výběrem', () => {
  it('blokované se přeskočí, ostatní dokončí; projekty a milníky se přeskočí jako dosud', () => {
    const d = doc([node('A'), node('B'), node('T1'), node('T2'), node('Volný'), node('P', 'project'), node('M', 'milestone')], [
      ['A', 'T1'],
      ['B', 'T2'],
    ]);
    const r = setStatusMany(d, ['T1', 'T2', 'Volný', 'A', 'P', 'M'], 'done', TODAY);
    expect(r.blocked).toEqual(['T1', 'T2']);
    expect(r.changed).toBe(2); // Volný + A
    expect(r.skipped).toBe(2);
    expect(r.data.nodes.T1!.status).toBe('new');
    expect(r.data.nodes.T2!.status).toBe('new');
    expect(r.data.nodes.Volný!.status).toBe('done');
    expect(r.data.nodes.A!.status).toBe('done');
  });

  it('jiný stav než Hotovo se nastaví i blokovaným', () => {
    const d = doc([node('A'), node('T')], [['A', 'T']]);
    const r = setStatusMany(d, ['T'], 'cancelled', TODAY);
    expect(r.data.nodes.T!.status).toBe('cancelled');
    expect(r.blocked ?? []).toEqual([]);
  });

  it('správné tvary čísel v oznámení', () => {
    expect(notCompletedText(1)).toBe('1 úkol nebyl označen jako hotový – čeká na blokující úkoly.');
    expect(notCompletedText(2)).toBe('2 úkoly nebyly označeny jako hotové – čekají na blokující úkoly.');
    expect(notCompletedText(4)).toBe('4 úkoly nebyly označeny jako hotové – čekají na blokující úkoly.');
    expect(notCompletedText(5)).toBe('5 úkolů nebylo označeno jako hotové – čekají na blokující úkoly.');
  });
});

describe('existující data se nemění', () => {
  const legacy = () => doc([node('A'), node('T', 'task', { status: 'done' })], [['A', 'T']]);

  it('hotový úkol s aktivním blokujícím zůstane Hotovo a je hlášený jako ⚠', () => {
    const d = legacy();
    expect(d.nodes.T!.status).toBe('done');
    const map = doneButBlocked(d, TODAY);
    expect([...map.keys()]).toEqual(['T']);
    expect(doneButBlockedText(map.get('T')!)).toBe('Hotovo, ale blokující úkol „A“ není dokončen.');
    expect(doneButBlockedText([{ title: 'A' }, { title: 'B' }])).toBe('Hotovo, ale blokující úkoly „A“, „B“ nejsou dokončeny.');
  });

  it('načtení dokumentu (migrace a normalizace) stav hotového blokovaného úkolu nezmění', () => {
    const full = { ...createEmptyDocument('X'), ...legacy() };
    const loaded = migrateDocument(JSON.parse(JSON.stringify(full)));
    expect(loaded.nodes.T!.status).toBe('done');
  });

  it('nová závislost na už hotový úkol je povolená, úkol se nemění', () => {
    const d = doc([node('A'), node('T', 'task', { status: 'done' })]);
    const after = unwrap(addLink(d, 'dependency', 'A', 'T'));
    expect(after.nodes.T!.status).toBe('done');
    expect(newlyDoneButBlocked(d, after, TODAY).map((n) => n.id)).toEqual(['T']);
  });
});

// ---------- cesty v aplikaci (store + akce) ----------

describe('cesty v aplikaci', () => {
  beforeEach(() => {
    vi.spyOn(console, 'debug').mockImplementation(() => undefined);
  });

  async function setup(nodes: MapNode[], deps: [string, string][]) {
    const { useDocStore } = await import('../src/store/docStore');
    const { useUiStore } = await import('../src/store/uiStore');
    const d = doc(nodes, deps);
    useDocStore.getState().load({ ...createEmptyDocument('X'), ...d }, { dirty: false, baseRevision: 0, resetHistory: true });
    useUiStore.getState().set({ toasts: [], today: TODAY, selection: [] });
    return { useDocStore, useUiStore };
  }

  it('zaškrtnutí / tlačítko Hotovo u blokovaného úkolu: nic se nezmění a oznámení vyjmenuje blokující (klikací)', async () => {
    const { useDocStore, useUiStore } = await setup([node('A'), node('B'), node('T')], [
      ['A', 'T'],
      ['B', 'T'],
    ]);
    const { toggleDone, setStatusOf } = await import('../src/app/actions');
    toggleDone('T');
    setStatusOf('T', 'done');
    expect(useDocStore.getState().doc!.nodes.T!.status).toBe('new');
    const last = useUiStore.getState().toasts.at(-1)!;
    expect(last.text).toBe('Nelze dokončit – čeká na:');
    expect(last.links?.map((l) => l.label)).toEqual(['„A“', '„B“']);
  });

  it('Zrušeno u blokovaného úkolu projde', async () => {
    const { useDocStore } = await setup([node('A'), node('T')], [['A', 'T']]);
    const { setStatusOf } = await import('../src/app/actions');
    setStatusOf('T', 'cancelled');
    expect(useDocStore.getState().doc!.nodes.T!.status).toBe('cancelled');
  });

  it('znovu otevření blokujícího úkolu upozorní na už dokončené úkoly', async () => {
    const { useDocStore, useUiStore } = await setup([node('A', 'task', { status: 'done' }), node('T', 'task', { status: 'done' })], [['A', 'T']]);
    const { setStatusOf } = await import('../src/app/actions');
    setStatusOf('A', 'in_progress');
    expect(useDocStore.getState().doc!.nodes.A!.status).toBe('in_progress');
    expect(useDocStore.getState().doc!.nodes.T!.status).toBe('done');
    const msg = useUiStore.getState().toasts.map((x) => x.text).join(' | ');
    expect(msg).toMatch(/Na „A“ závisí už dokončené úkoly/);
  });

  it('hromadné „Označit jako hotové“: ostatní dokončí, počet přeskočených ohlásí', async () => {
    const { useDocStore, useUiStore } = await setup([node('A'), node('T1'), node('T2'), node('Volný')], [
      ['A', 'T1'],
      ['A', 'T2'],
    ]);
    useUiStore.getState().set({ selection: ['T1', 'T2', 'Volný'] });
    const { markSelectionDone } = await import('../src/app/bulkActions');
    markSelectionDone();
    const nodes = useDocStore.getState().doc!.nodes;
    expect([nodes.T1!.status, nodes.T2!.status, nodes.Volný!.status]).toEqual(['new', 'new', 'done']);
    const last = useUiStore.getState().toasts.at(-1)!;
    expect(last.text).toBe('2 úkoly nebyly označeny jako hotové – čekají na blokující úkoly.');
    expect(last.links?.map((l) => l.label)).toEqual(['„T1“', '„T2“']);
  });

  it('nová závislost na už hotový úkol: povolena, úkol zůstane Hotovo, upozornění', async () => {
    const { useDocStore, useUiStore } = await setup([node('A'), node('T', 'task', { status: 'done' })], []);
    const { createLink } = await import('../src/app/linkActions');
    expect(createLink('dependency', 'A', 'T')).toBe(true);
    expect(useDocStore.getState().doc!.nodes.T!.status).toBe('done');
    expect(useUiStore.getState().toasts.at(-1)!.text).toMatch(/„T“ je už Hotovo, ale čeká na „A“/);
  });

  it('Zpět vrátí i dřívější stav Hotovo (historie funguje jako dosud)', async () => {
    const { useDocStore } = await setup([node('A', 'task', { status: 'done' }), node('T', 'task', { status: 'done' })], [['A', 'T']]);
    const { setStatusOf } = await import('../src/app/actions');
    setStatusOf('T', 'in_progress');
    setStatusOf('A', 'in_progress');
    useDocStore.getState().undo();
    useDocStore.getState().undo();
    expect(useDocStore.getState().doc!.nodes.T!.status).toBe('done');
    useDocStore.getState().redo();
    expect(useDocStore.getState().doc!.nodes.T!.status).toBe('in_progress');
  });
});
