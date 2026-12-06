/**
 * Barevné uzly podle projektu (v1.2.0): barva podbarvení úkolů a milníků.
 *
 * Projekt uzlu = nejbližší předek typu projekt (stejně jako barva hierarchické
 * spojnice). Sdílený uzel (víc rodičů) se zbarví, jen když VŠECHNY jeho cesty
 * nahoru vedou do stejného projektu; jinak zůstane neutrální. Uzel bez projektu
 * (volně na ploše) a projekty samotné se nepodbarvují.
 *
 * Čistá funkce nad dokumentem: O(uzly + vazby), počítá se jednou na změnu dokumentu.
 */
import { buildHierarchyIndex, type HierarchyIndex } from './graph';
import { colorHex } from './labels';
import type { DocData } from './types';

/** Kam vedou cesty nahoru: id projektu, „žádný projekt“, nebo „různé projekty“. */
type Owner = string | typeof NONE | typeof MIXED;
const NONE = '\u0000none';
const MIXED = '\u0000mixed';

/** Projekt, do kterého vedou všechny cesty uzlu; null = žádný nebo různé (neutrální). */
export function tintProjectId(data: DocData, nodeId: string, index?: HierarchyIndex): string | null {
  const n = data.nodes[nodeId];
  if (!n || n.deletedAt || n.type === 'project') return null;
  const owner = ownerOf(data, index ?? buildHierarchyIndex(data), nodeId, new Map(), new Set());
  return owner === NONE || owner === MIXED ? null : owner;
}

function ownerOf(data: DocData, idx: HierarchyIndex, id: string, memo: Map<string, Owner>, visiting: Set<string>): Owner {
  const known = memo.get(id);
  if (known !== undefined) return known;
  const n = data.nodes[id];
  if (!n || n.deletedAt) return NONE;
  if (n.type === 'project') return id;
  if (visiting.has(id)) return NONE; // cyklus (nemá nastat) – bezpečně neutrálně
  visiting.add(id);
  const parents = idx.parents.get(id) ?? [];
  let result: Owner = NONE;
  for (let i = 0; i < parents.length; i++) {
    const o = ownerOf(data, idx, parents[i]!.source, memo, visiting);
    if (i === 0) result = o;
    else if (o !== result) {
      result = MIXED;
      break;
    }
  }
  visiting.delete(id);
  memo.set(id, result);
  return result;
}

/**
 * Barvy podbarvení všech živých úkolů a milníků: id uzlu → hex barvy projektu.
 * Uzly bez barvy (neutrální) v mapě nejsou.
 */
export function projectTints(data: DocData, index?: HierarchyIndex): Map<string, string> {
  const idx = index ?? buildHierarchyIndex(data);
  const memo = new Map<string, Owner>();
  const out = new Map<string, string>();
  for (const n of Object.values(data.nodes)) {
    if (n.deletedAt || n.type === 'project') continue;
    const owner = ownerOf(data, idx, n.id, memo, new Set());
    if (owner === NONE || owner === MIXED) continue;
    const p = data.nodes[owner];
    if (p) out.set(n.id, colorHex(p.color));
  }
  return out;
}
