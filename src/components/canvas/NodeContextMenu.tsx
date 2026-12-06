import {
  Lock,
  CircleCheck,
  CircleDot,
  Crosshair,
  CornerDownRight,
  Flag,
  FolderPlus,
  FoldVertical,
  Link2,
  Milestone,
  Network,
  Pin,
  PinOff,
  UnfoldVertical,
  GitFork,
  ListPlus,
  MoveRight,
  RotateCcw,
  StickyNote,
  Trash2,
  Unlink,
} from 'lucide-react';
import { useCallback } from 'react';
import {
  addChildTo,
  addSiblingTo,
  createProject,
  deleteWithConfirm,
  detachFrom,
  setPriorityOf,
  setStatusOf,
  toggleDone,
} from '../../app/actions';
import { addMilestone, startLinkPick, toggleCollapse } from '../../app/linkActions';
import { PRIORITY_META, PRIORITY_ORDER, STATUS_META, STATUS_ORDER } from '../common/statusMeta';
import { parentEdges } from '../../model/graph';
import { activeBlockers } from '../../model/blocking';
import { useDocStore } from '../../store/docStore';
import { useUiStore } from '../../store/uiStore';
import { Menu, type MenuEntry } from '../common/Menu';
import { selectionMenuEntries } from './MultiSelect';
import { toggleNodeLock } from '../../app/lockActions';
import { arrangeSelection, lastLayoutDir } from '../../app/layoutActions';
import { setPriorityOfSelection, setStatusOfSelection } from '../../app/bulkActions';

const I = 17;

/** Akce uzlu – sdílené kontextovou nabídkou a detailem. `at` = místo pro podnabídku. */
export function nodeMenuEntries(nodeId: string, at?: { x: number; y: number }): MenuEntry[] {
  const doc = useDocStore.getState().doc;
  const ui = useUiStore.getState();
  if (!doc?.nodes[nodeId]) return [];
  const parents = parentEdges(doc, nodeId);
  const node = doc.nodes[nodeId]!;
  const pos = at ?? { x: window.innerWidth / 2 - 110, y: window.innerHeight / 3 };
  const milestone = node.type === 'milestone';
  const hasKids = Object.values(doc.edges).some(
    (e) => e.kind === 'hierarchy' && e.source === nodeId && !doc.nodes[e.target]?.deletedAt,
  );
  const entries: MenuEntry[] = milestone ? [] : [
    node.status === 'done'
      ? { key: 'reopen', label: 'Znovu otevřít', icon: <RotateCcw size={I} />, onSelect: () => toggleDone(nodeId) }
      : activeBlockers(doc, nodeId, ui.today).length
        ? { key: 'done', label: 'Hotovo – čeká na blokující', icon: <Lock size={I} />, onSelect: () => toggleDone(nodeId) }
        : { key: 'done', label: 'Hotovo', icon: <CircleCheck size={I} />, onSelect: () => toggleDone(nodeId) },
    {
      key: 'status',
      label: `Stav: ${STATUS_META[node.status].label}…`,
      icon: <CircleDot size={I} />,
      onSelect: () => ui.set({ subMenu: { ...pos, nodeId, kind: 'status' } }),
    },
    {
      key: 'priority',
      label: `Priorita: ${PRIORITY_META[node.priority].label}…`,
      icon: <Flag size={I} />,
      onSelect: () => ui.set({ subMenu: { ...pos, nodeId, kind: 'priority' } }),
    },
    'sep',
  ];
  if (!milestone) {
    entries.push({ key: 'child', label: 'Přidat podúkol', icon: <CornerDownRight size={I} />, kbd: 'Tab', onSelect: () => addChildTo(nodeId) });
  }
  entries.push(
    { key: 'sib', label: 'Přidat sourozence', icon: <ListPlus size={I} />, kbd: 'Enter', onSelect: () => addSiblingTo(nodeId) },
  );
  if (!milestone) {
    entries.push({ key: 'msChild', label: 'Přidat milník jako poduzel', icon: <Milestone size={I} />, onSelect: () => addMilestone(nodeId, 'child') });
  }
  entries.push(
    { key: 'msSib', label: 'Přidat milník jako sourozence', icon: <Milestone size={I} />, onSelect: () => addMilestone(nodeId, 'sibling') },
    { key: 'link', label: 'Propojit s…', icon: <Link2 size={I} />, onSelect: () => startLinkPick(nodeId) },
  );
  if (hasKids) {
    const last = lastLayoutDir();
    entries.push(
      { key: 'arrangeR', label: 'Uspořádat větev doprava', icon: <Network size={I} style={{ transform: 'rotate(-90deg)' }} />, kbd: last === 'right' ? 'L' : undefined, onSelect: () => void arrangeSelection('right', [nodeId]) },
      { key: 'arrangeD', label: 'Uspořádat větev dolů', icon: <Network size={I} />, kbd: last === 'down' ? 'L' : undefined, onSelect: () => void arrangeSelection('down', [nodeId]) },
    );
    entries.push(
      node.collapsed
        ? { key: 'expand', label: 'Rozbalit větev', icon: <UnfoldVertical size={I} />, kbd: 'Mezera', onSelect: () => toggleCollapse(nodeId) }
        : { key: 'collapse', label: 'Sbalit větev', icon: <FoldVertical size={I} />, kbd: 'Mezera', onSelect: () => toggleCollapse(nodeId) },
    );
  }
  entries.push({ key: 'notes', label: 'Poznámky', icon: <StickyNote size={I} />, onSelect: () => ui.set({ notesFor: nodeId }) });
  entries.push(
    node.positionLocked
      ? { key: 'unpin', label: 'Odemknout pozici', icon: <PinOff size={I} />, kbd: 'P', onSelect: () => toggleNodeLock([nodeId]) }
      : { key: 'pin', label: 'Zamknout pozici', icon: <Pin size={I} />, kbd: 'P', onSelect: () => toggleNodeLock([nodeId]) },
  );
  // Projekt je vždy na nejvyšší úrovni – nejde ho přesunout pod jiný uzel.
  if (node.type !== 'project') entries.push(
    'sep',
    {
      key: 'move',
      label: 'Přesunout pod…',
      icon: <MoveRight size={I} />,
      onSelect: () => ui.set({ picker: { mode: 'move', nodeId, fromParentId: parents[0]?.source ?? null } }),
    },
    {
      key: 'addParent',
      label: 'Přidat dalšího rodiče…',
      icon: <GitFork size={I} />,
      onSelect: () => ui.set({ picker: { mode: 'addParent', nodeId, fromParentId: null } }),
    },
  );
  for (const p of parents) {
    const name = doc.nodes[p.source]?.title.trim() || 'bez názvu';
    entries.push({
      key: `detach-${p.id}`,
      label: parents.length > 1 ? `Odpojit od „${name}“` : 'Odpojit od rodiče',
      icon: <Unlink size={I} />,
      onSelect: () => detachFrom(nodeId, p.source),
    });
  }
  entries.push(
    'sep',
    { key: 'focus', label: 'Vystředit', icon: <Crosshair size={I} />, kbd: 'F', onSelect: () => ui.focusNode(nodeId) },
    { key: 'del', label: 'Smazat…', icon: <Trash2 size={I} />, kbd: 'Del', danger: true, onSelect: () => void deleteWithConfirm(nodeId) },
  );
  return entries;
}

function SubMenu() {
  const sub = useUiStore((s) => s.subMenu);
  const node = useDocStore((s) => (sub ? s.doc?.nodes[sub.nodeId] : undefined));
  const doc = useDocStore((s) => s.doc);
  const today = useUiStore((s) => s.today);
  const close = useCallback(() => useUiStore.getState().set({ subMenu: null }), []);
  if (!sub || !node) return null;
  const entries: MenuEntry[] =
    sub.kind === 'status'
      ? [
          { title: 'Stav' },
          ...STATUS_ORDER.map((st) => {
            const m = STATUS_META[st];
            // Jeden uzel: Hotovo u blokovaného se zámkem (výběr se ověří hromadně a ohlásí počet).
            const locked = !sub.nodeIds && st === 'done' && node.status !== 'done' && !!doc && activeBlockers(doc, node.id, today).length > 0;
            return {
              key: st,
              label: !sub.nodeIds && node.status === st ? `${m.label} ✓` : locked ? `${m.label} – čeká na blokující` : m.label,
              icon: locked ? <Lock size={I} /> : <m.Icon size={I} />,
              onSelect: () => (sub.nodeIds ? setStatusOfSelection(st) : setStatusOf(sub.nodeId, st)),
            };
          }),
        ]
      : [
          { title: 'Priorita' },
          ...PRIORITY_ORDER.map((p) => ({
            key: p,
            label: !sub.nodeIds && node.priority === p ? `${PRIORITY_META[p].label} ✓` : PRIORITY_META[p].label,
            icon: <span className="prio-dot" style={{ background: PRIORITY_META[p].color }} />,
            onSelect: () => (sub.nodeIds ? setPriorityOfSelection(p) : setPriorityOf(sub.nodeId, p)),
          })),
        ];
  return <Menu x={sub.x} y={sub.y} entries={entries} onClose={close} />;
}

export function NodeContextMenu() {
  const menu = useUiStore((s) => s.contextMenu);
  const close = useCallback(() => useUiStore.getState().set({ contextMenu: null }), []);
  if (!menu) return <SubMenu />;
  let entries: MenuEntry[];
  const sel = useUiStore.getState().selection;
  if (menu.nodeId && sel.length > 1 && sel.includes(menu.nodeId)) {
    // Nabídka nad výběrem více uzlů: hromadné akce.
    return <Menu x={menu.x} y={menu.y} entries={selectionMenuEntries({ x: menu.x, y: menu.y })} onClose={close} />;
  }
  if (menu.nodeId) {
    const title = useDocStore.getState().doc?.nodes[menu.nodeId]?.title.trim() || 'Bez názvu';
    entries = [{ title }, ...nodeMenuEntries(menu.nodeId, { x: menu.x, y: menu.y })];
  } else {
    entries = [
      {
        key: 'newProject',
        label: 'Nový projekt zde',
        icon: <FolderPlus size={I} />,
        onSelect: () => createProject(menu.flowPos),
      },
    ];
  }
  return <Menu x={menu.x} y={menu.y} entries={entries} onClose={close} />;
}
