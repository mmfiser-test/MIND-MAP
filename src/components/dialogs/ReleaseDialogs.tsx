/**
 * v1.1.0: pruh testovací verze, oznámení o aktualizaci, přehled změn
 * a sekce „Zálohy před aktualizací“ v O aplikaci.
 */
import { Download, History, RotateCcw, Sparkles, TriangleAlert, X } from 'lucide-react';
import { Fragment, useCallback, useEffect, useState, type ReactNode } from 'react';
import { downloadBackup, formatBackupDate, restoreBackup } from '../../app/backupActions';
import { sectionsSince, CHANGELOG } from '../../app/changelog';
import { dismissUpdateNotice } from '../../app/session';
import { DISPLAY_VERSION, IS_TEST } from '../../env';
import { listBackups, MAX_BACKUPS, type BackupInfo } from '../../storage/backups';
import { useUiStore } from '../../store/uiStore';
import { Dialog } from './Dialog';

export const TEST_BANNER_TEXT = 'TESTOVACÍ VERZE – nepracujte zde se skutečnými daty';

/** Stálý pruh testovací verze (v ostré verzi se nevykreslí). */
export function TestBanner() {
  if (!IS_TEST) return null;
  return (
    <div className="env-banner" role="note">
      <TriangleAlert size={15} aria-hidden /> {TEST_BANNER_TEXT}
    </div>
  );
}

/** Jednorázové oznámení po aktualizaci aplikace. */
export function UpdatedNotice() {
  const from = useUiStore((s) => s.updatedFrom);
  const phase = useUiStore((s) => s.phase);
  if (from === null || phase !== 'ready') return null;
  return (
    <div className="update-banner updated-notice" role="status">
      <Sparkles size={16} aria-hidden />
      <span>Aplikace byla aktualizována na verzi {DISPLAY_VERSION}.</span>
      <button className="btn small primary" onClick={() => useUiStore.getState().set({ changelogOpen: true })}>
        Co je nového
      </button>
      <button className="icon-btn" aria-label="Zavřít oznámení" onClick={dismissUpdateNotice}>
        <X size={16} />
      </button>
    </div>
  );
}

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

/** Jednoduché vykreslení řádků z CHANGELOG.md (odstavce, odrážky). */
function Markdown({ lines }: { lines: string[] }) {
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={blocks.length}>
          {list.map((l, i) => (
            <li key={i}>{inline(l)}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (/^[-*] /.test(line)) {
      list.push(line.slice(2));
      continue;
    }
    flush();
    if (line) blocks.push(<p key={blocks.length}>{inline(line)}</p>);
  }
  flush();
  return <>{blocks}</>;
}

/** Přehled změn: po aktualizaci verze od předchozí, jinak posledních pár verzí. */
export function ChangelogDialog() {
  const open = useUiStore((s) => s.changelogOpen);
  const from = useUiStore((s) => s.updatedFrom);
  if (!open) return null;
  const close = () => {
    useUiStore.getState().set({ changelogOpen: false });
    if (useUiStore.getState().updatedFrom !== null) dismissUpdateNotice();
  };
  const visible = (list: typeof CHANGELOG) => list.filter((s) => s.lines.some((l) => l.trim()));
  let sections = from !== null ? visible(sectionsSince(from || null, __APP_SEMVER__)) : [];
  if (!sections.length) sections = visible(CHANGELOG).slice(0, 3);
  return (
    <Dialog title="Co je nového" onClose={close} wide className="changelog-dialog" footer={<button className="btn primary" onClick={close} data-autofocus>Zavřít</button>}>
      {sections.map((s) => (
        <section key={s.version}>
          <h3>
            v{s.version}
            {s.title ? ` – ${s.title}` : ''}
          </h3>
          <Markdown lines={s.lines} />
        </section>
      ))}
      {!sections.length && <p>Přehled změn není k dispozici.</p>}
    </Dialog>
  );
}

const REASON: Record<BackupInfo['meta']['reason'], string> = {
  update: 'před aktualizací',
  migration: 'před převodem dat',
  restore: 'před obnovením zálohy',
};

/** Sekce „Zálohy před aktualizací“ v O aplikaci. */
export function BackupsSection() {
  const [items, setItems] = useState<BackupInfo[] | null>(null);
  const reload = useCallback(() => {
    listBackups()
      .then(setItems)
      .catch(() => setItems([]));
  }, []);
  useEffect(reload, [reload]);
  return (
    <div className="field backups">
      <span>
        <History size={14} aria-hidden /> Zálohy před aktualizací
      </span>
      <div className="muted">
        Před každou aktualizací aplikace a převodem dat se v prohlížeči uloží zašifrovaná kopie předchozího stavu (posledních {MAX_BACKUPS}).
      </div>
      {items === null ? (
        <div className="muted">Načítám…</div>
      ) : items.length === 0 ? (
        <div className="muted">Zatím žádné zálohy.</div>
      ) : (
        <ul className="backup-list">
          {items.map((b) => (
            <li key={b.id}>
              <div>
                <strong>{formatBackupDate(b.meta.createdAt)}</strong>
                <div className="muted">
                  {REASON[b.meta.reason]} {b.meta.toVersion} · data z verze {b.meta.fromVersion ?? 'starší než 1.1.0'}
                </div>
              </div>
              <div className="backup-actions">
                <button className="btn small" onClick={() => void restoreBackup(b.id).then((ok) => ok && reload())}>
                  <RotateCcw size={15} /> Obnovit
                </button>
                <button className="btn small" onClick={() => void downloadBackup(b.id, b.meta.createdAt)}>
                  <Download size={15} /> Stáhnout jako soubor
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
