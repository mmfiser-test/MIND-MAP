/** v1.2.0 – Barevné uzly podle projektu: určení barvy, přepínač a jeho úložiště. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createNode } from '../src/model/factory';
import { addChild, addParent, detachFromParent, moveBranch, updateNode } from '../src/model/hierarchy';
import { colorHex } from '../src/model/labels';
import { projectTints, tintProjectId } from '../src/model/tint';
import { restoreBatch, trashBranch } from '../src/model/trash';
import type { DocData, MapNode, OpResult } from '../src/model/types';

function unwrap(r: OpResult): DocData {
  if (!r.ok) throw new Error(r.reason);
  return r.data;
}
let t = 0;
const node = (id: string, type: MapNode['type'] = 'task', extra: Partial<MapNode> = {}): MapNode => ({
  ...createNode({ id, type, title: id, createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, t++)).toISOString() }),
  ...extra,
});

/**
 *   A (projekt, červená) ─ A1 ─ A11 ─ A111
 *                        └ M (milník)
 *   B (projekt, zelená)  ─ B1
 *   F (volný úkol) ─ F1
 */
function sample(): DocData {
  let d: DocData = { nodes: {}, edges: {} };
  for (const n of [node('A', 'project', { color: 'red' }), node('B', 'project', { color: 'green' }), node('F')]) d.nodes[n.id] = n;
  d = unwrap(addChild(d, 'A', node('A1')));
  d = unwrap(addChild(d, 'A1', node('A11')));
  d = unwrap(addChild(d, 'A11', node('A111')));
  d = unwrap(addChild(d, 'A', node('M', 'milestone')));
  d = unwrap(addChild(d, 'B', node('B1')));
  d = unwrap(addChild(d, 'F', node('F1')));
  return d;
}
const RED = colorHex('red');
const GREEN = colorHex('green');

describe('barva uzlu podle projektu', () => {
  it('úkol, podúkol v libovolné hloubce i milník dostanou barvu svého projektu', () => {
    const tints = projectTints(sample());
    expect(tints.get('A1')).toBe(RED);
    expect(tints.get('A11')).toBe(RED);
    expect(tints.get('A111')).toBe(RED);
    expect(tints.get('M')).toBe(RED);
    expect(tints.get('B1')).toBe(GREEN);
  });

  it('projektové uzly se nepodbarvují', () => {
    const tints = projectTints(sample());
    expect(tints.has('A')).toBe(false);
    expect(tints.has('B')).toBe(false);
    expect(tintProjectId(sample(), 'A')).toBeNull();
  });

  it('uzel bez projektu (volně na ploše) zůstane neutrální', () => {
    const tints = projectTints(sample());
    expect(tints.has('F')).toBe(false);
    expect(tints.has('F1')).toBe(false);
  });

  it('sdílený uzel: všechny cesty do stejného projektu → barva projektu', () => {
    let d = sample();
    d = unwrap(addParent(d, 'A111', 'A1')); // A111 pod A11 i pod A1 – obě cesty vedou do A
    expect(tintProjectId(d, 'A111')).toBe('A');
    expect(projectTints(d).get('A111')).toBe(RED);
  });

  it('sdílený uzel v různých projektech → neutrální (i jeho podúkoly)', () => {
    let d = sample();
    d = unwrap(addParent(d, 'A11', 'B1'));
    d = unwrap(addChild(d, 'A11', node('X')));
    const tints = projectTints(d);
    expect(tints.has('A11')).toBe(false);
    expect(tints.has('A111')).toBe(false);
    expect(tints.has('X')).toBe(false);
    expect(tints.get('A1')).toBe(RED);
  });

  it('sdílený uzel pod projektem a pod volným úkolem → neutrální', () => {
    let d = sample();
    d = unwrap(addParent(d, 'A1', 'F1'));
    expect(projectTints(d).has('A1')).toBe(false);
  });

  it('po přesunu pod jiný projekt se barva změní', () => {
    let d = sample();
    d = unwrap(moveBranch(d, 'A11', 'A1', 'B1'));
    const tints = projectTints(d);
    expect(tints.get('A11')).toBe(GREEN);
    expect(tints.get('A111')).toBe(GREEN);
    expect(tints.get('A1')).toBe(RED);
  });

  it('změna barvy projektu se projeví u všech jeho uzlů', () => {
    const d = unwrap(updateNode(sample(), 'A', { color: 'blue' }));
    expect(projectTints(d).get('A111')).toBe(colorHex('blue'));
  });

  it('odpojení od rodiče: uzel bez projektu je neutrální, sdílený po odpojení získá barvu', () => {
    let d = sample();
    d = unwrap(detachFromParent(d, 'A11', 'A1'));
    expect(projectTints(d).has('A11')).toBe(false);
    let s = sample();
    s = unwrap(addParent(s, 'A11', 'B1'));
    expect(projectTints(s).has('A11')).toBe(false);
    s = unwrap(detachFromParent(s, 'A11', 'B1'));
    expect(projectTints(s).get('A11')).toBe(RED);
  });

  it('uzel v koši se nepodbarvuje a po obnovení barvu znovu dostane', () => {
    let d = unwrap(trashBranch(sample(), 'A11', { batchId: 'k1' }));
    expect(projectTints(d).has('A11')).toBe(false);
    expect(projectTints(d).has('A111')).toBe(false);
    expect(tintProjectId(d, 'A11')).toBeNull();
    const r = restoreBatch(d, 'k1');
    if ('error' in r) throw new Error(r.error);
    d = r.data;
    expect(projectTints(d).get('A11')).toBe(RED);
    expect(projectTints(d).get('A111')).toBe(RED);
  });

  it('sdílený uzel, jehož druhý rodič je v koši, má barvu zbývajícího projektu', () => {
    let d = sample();
    d = unwrap(addParent(d, 'A11', 'B1'));
    d = unwrap(trashBranch(d, 'B1', { batchId: 'k2' }));
    expect(projectTints(d).get('A11')).toBe(RED);
  });

  it('výpočet pro 1 000 uzlů je rychlý', () => {
    let d: DocData = { nodes: {}, edges: {} };
    for (let p = 0; p < 20; p++) d.nodes[`P${p}`] = node(`P${p}`, 'project', { color: 'blue' });
    for (let i = 0; i < 980; i++) d = unwrap(addChild(d, i < 20 ? `P${i}` : `T${i - 20}`, node(`T${i}`)));
    const start = performance.now();
    const tints = projectTints(d);
    expect(performance.now() - start).toBeLessThan(50);
    expect(tints.size).toBe(980);
  });
});

describe('přepínač „Barevné uzly podle projektu“', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  function fakeStorage(init: Record<string, string> = {}) {
    const m = new Map(Object.entries(init));
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    });
    return m;
  }

  it('výchozí stav je vypnuto (notebook i telefon)', async () => {
    fakeStorage();
    for (const coarse of [false, true]) {
      vi.stubGlobal('window', { matchMedia: (q: string) => ({ matches: q.includes('coarse') ? coarse : false }) });
      vi.resetModules();
      const { useUiStore } = await import('../src/store/uiStore');
      expect(useUiStore.getState().tintNodes).toBe(false);
    }
  });

  it('volba se pamatuje v prohlížeči (ostrá verze: „mapa-tint-nodes“)', async () => {
    const m = fakeStorage();
    vi.resetModules();
    const { writeFlag, TINT_NODES_PREF } = await import('../src/store/uiStore');
    writeFlag(TINT_NODES_PREF, true);
    expect(m.get('mapa-tint-nodes')).toBe('1');
    vi.resetModules();
    const { useUiStore } = await import('../src/store/uiStore');
    expect(useUiStore.getState().tintNodes).toBe(true);
  });

  it('testovací verze používá vlastní klíč a ostrou volbu nečte', async () => {
    vi.stubEnv('VITE_APP_ENV', 'test');
    const m = fakeStorage({ 'mapa-tint-nodes': '1' }); // zapnuto v ostré verzi
    vi.resetModules();
    const { useUiStore, writeFlag, TINT_NODES_PREF } = await import('../src/store/uiStore');
    expect(useUiStore.getState().tintNodes).toBe(false);
    writeFlag(TINT_NODES_PREF, true);
    expect(m.get('mapa-test-tint-nodes')).toBe('1');
    expect(m.get('mapa-tint-nodes')).toBe('1'); // ostrá hodnota beze změny
    m.set('mapa-tint-nodes', '0');
    vi.resetModules();
    const again = await import('../src/store/uiStore');
    expect(again.useUiStore.getState().tintNodes).toBe(true);
  });

  it('volba se neukládá do dokumentu ani souboru', async () => {
    const { createEmptyDocument } = await import('../src/model/factory');
    const doc = createEmptyDocument('X');
    expect(JSON.stringify(doc)).not.toMatch(/tint/i);
    const { DEFAULT_SETTINGS } = await import('../src/storage/db');
    expect(Object.keys(DEFAULT_SETTINGS).join(',')).not.toMatch(/tint/i);
  });
});
