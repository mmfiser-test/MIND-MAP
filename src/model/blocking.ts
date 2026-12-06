/**
 * Blokující závislosti (fáze 3). Od v1.3.0 blokovaný uzel nelze dokončit (canComplete);
 * existující data se ale nikdy nemění – už hotové blokované uzly jen označí doneButBlocked.
 *  - úkol / projekt blokuje, dokud není Hotovo ani Zrušeno
 *  - milník blokuje, dokud jeho datum nenastalo (v den milníku už ne; bez data neblokuje)
 */
import type { Ymd } from './dates';
import type { DocData, MapNode } from './types';

export function isBlocking(n: MapNode | undefined, today: Ymd): boolean {
  if (!n || n.deletedAt) return false;
  if (n.type === 'milestone') return !!n.dueDate && today < n.dueDate;
  return n.status !== 'done' && n.status !== 'cancelled';
}

/** Uzly, na které uzel `id` čeká (aktivní blokující závislosti), seřazené podle názvu. */
export function activeBlockers(data: DocData, id: string, today: Ymd): MapNode[] {
  const out: MapNode[] = [];
  for (const e of Object.values(data.edges)) {
    if (e.kind !== 'dependency' || e.target !== id) continue;
    const src = data.nodes[e.source];
    if (isBlocking(src, today)) out.push(src!);
  }
  return out.sort((a, b) => a.title.localeCompare(b.title, 'cs'));
}

/** Mapa uzel → blokující uzly pro celý dokument (jeden průchod vazbami). */
export function blockersIndex(data: DocData, today: Ymd): Map<string, MapNode[]> {
  const map = new Map<string, MapNode[]>();
  for (const e of Object.values(data.edges)) {
    if (e.kind !== 'dependency') continue;
    const t = data.nodes[e.target];
    if (!t || t.deletedAt) continue;
    const src = data.nodes[e.source];
    if (!isBlocking(src, today)) continue;
    let l = map.get(e.target);
    if (!l) map.set(e.target, (l = []));
    l.push(src!);
  }
  for (const l of map.values()) l.sort((a, b) => a.title.localeCompare(b.title, 'cs'));
  return map;
}

/** „A“, „B“ a 2 další */
export function listNames(nodes: { title: string }[], max = 3): string {
  const names = nodes.slice(0, max).map((n) => `„${n.title.trim() || 'bez názvu'}“`);
  const more = nodes.length - max;
  return more > 0 ? `${names.join(', ')} a ${more} ${more === 1 ? 'další' : 'dalších'}` : names.join(', ');
}

// ---------- v1.3.0: blokovaný uzel nelze dokončit ----------

export type CompleteCheck = { ok: true } | { ok: false; reason: string; blockers: MapNode[] };

/** Text: proč uzel nejde dokončit. */
export function cannotCompleteText(blockers: { title: string }[]): string {
  return `Nelze dokončit – čeká na: ${listNames(blockers, 5)}.`;
}

/**
 * Smí se uzel nastavit na Hotovo? Jediné místo pravidla (v1.3.0):
 * úkol ani projekt s aktivní blokující závislostí dokončit nelze. Ostatní stavy
 * (i Zrušeno) jsou povolené. Milníky nemají stav – pravidlo se jich netýká.
 */
export function canComplete(data: DocData, id: string, today: Ymd): CompleteCheck {
  const n = data.nodes[id];
  if (!n || n.deletedAt) return { ok: false, reason: 'Uzel neexistuje.', blockers: [] };
  if (n.type === 'milestone') return { ok: true };
  const blockers = activeBlockers(data, id, today);
  return blockers.length ? { ok: false, reason: cannotCompleteText(blockers), blockers } : { ok: true };
}

/**
 * Uzly, které už JSOU Hotovo, ale mají aktivní blokující závislost (vznikly dřív,
 * nebo byl blokující úkol znovu otevřen). Stav se jim nemění – jen se označí ⚠.
 */
export function doneButBlocked(data: DocData, today: Ymd, index?: Map<string, MapNode[]>): Map<string, MapNode[]> {
  const idx = index ?? blockersIndex(data, today);
  const out = new Map<string, MapNode[]>();
  for (const [id, blockers] of idx) {
    const n = data.nodes[id];
    if (n && !n.deletedAt && n.type !== 'milestone' && n.status === 'done') out.set(id, blockers);
  }
  return out;
}

/** „Hotovo, ale blokující úkol „A“ není dokončen.“ */
export function doneButBlockedText(blockers: { title: string }[]): string {
  return blockers.length === 1
    ? `Hotovo, ale blokující úkol ${listNames(blockers)} není dokončen.`
    : `Hotovo, ale blokující úkoly ${listNames(blockers)} nejsou dokončeny.`;
}

/** Uzly, které se změnou z `before` na `after` nově staly „hotovými, ale blokovanými“. */
export function newlyDoneButBlocked(before: DocData, after: DocData, today: Ymd): MapNode[] {
  const old = doneButBlocked(before, today);
  const out: MapNode[] = [];
  for (const id of doneButBlocked(after, today).keys()) if (!old.has(id)) out.push(after.nodes[id]!);
  return out.sort((a, b) => a.title.localeCompare(b.title, 'cs'));
}

/** Tvary: „1 úkol nebyl“, „2 úkoly nebyly“, „5 úkolů nebylo“ označeno jako hotové. */
export function notCompletedText(count: number): string {
  if (count === 1) return '1 úkol nebyl označen jako hotový – čeká na blokující úkoly.';
  if (count >= 2 && count <= 4) return `${count} úkoly nebyly označeny jako hotové – čekají na blokující úkoly.`;
  return `${count} úkolů nebylo označeno jako hotové – čekají na blokující úkoly.`;
}
