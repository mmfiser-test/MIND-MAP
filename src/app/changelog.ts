/**
 * Přehled změn přibalený do aplikace z CHANGELOG.md při sestavení
 * (funguje offline, žádný síťový požadavek).
 *
 * Značky v CHANGELOG.md (v aplikaci se nezobrazují):
 *  - `<!-- bez oznámení -->` v sekci verze: po aktualizaci na tuto verzi se uživatelům
 *    neukáže oznámení „Aplikace byla aktualizována“ (interní / technické verze),
 *  - `<!-- interní -->` … `<!-- /interní -->`: část jen pro správce, v „Co je nového“ se vynechá.
 */
import changelogMd from '../../CHANGELOG.md?raw';

export interface ChangelogSection {
  version: string;
  title: string;
  /** Řádky markdownu pro uživatele (odstavce, **tučné** nadpisy, odrážky) – bez interních částí. */
  lines: string[];
  /** Ukázat po aktualizaci na tuto verzi oznámení? */
  notify: boolean;
}

const NO_NOTICE = /^<!--\s*bez oznámení\s*-->$/i;
const INTERNAL_START = /^<!--\s*interní\s*-->$/i;
const INTERNAL_END = /^<!--\s*\/interní\s*-->$/i;

const HEAD = /^## v(\d+\.\d+\.\d+)\s*(?:[–-]\s*(.*))?$/;

export function parseChangelog(md: string): ChangelogSection[] {
  const out: ChangelogSection[] = [];
  let cur: ChangelogSection | null = null;
  let internal = false;
  for (const line of md.split(/\r?\n/)) {
    const t = line.trim();
    const m = HEAD.exec(t);
    if (m) {
      cur = { version: m[1]!, title: (m[2] ?? '').trim(), lines: [], notify: true };
      internal = false;
      out.push(cur);
    } else if (line.startsWith('## ')) {
      cur = null;
    } else if (cur) {
      if (NO_NOTICE.test(t)) cur.notify = false;
      else if (INTERNAL_START.test(t)) internal = true;
      else if (INTERNAL_END.test(t)) internal = false;
      else if (!internal && !/^<!--.*-->$/.test(t)) cur.lines.push(line);
    }
  }
  for (const s of out) {
    while (s.lines.length && !s.lines[0]!.trim()) s.lines.shift();
    while (s.lines.length && !s.lines.at(-1)!.trim()) s.lines.pop();
  }
  return out;
}

/** Porovnání verzí „1.2.3“ (záporné = a je starší). */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('-')[0]!.split('.').map(Number);
  const pb = b.split('-')[0]!.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

/**
 * Sekce novější než `from` a nejvýš `to`, nejnovější první.
 * Bez `from` (neznámá předchozí verze) jen sekce verze `to`.
 */
export function sectionsSince(from: string | null, to: string, all: ChangelogSection[] = CHANGELOG): ChangelogSection[] {
  return all
    .filter((s) => compareVersions(s.version, to) <= 0 && (from ? compareVersions(s.version, from) > 0 : compareVersions(s.version, to) === 0))
    .sort((a, b) => compareVersions(b.version, a.version));
}

/**
 * Má se po aktualizaci z `from` na `to` ukázat oznámení? Jen když aspoň jedna
 * z verzí mezi nimi je pro uživatele (nemá značku „bez oznámení“).
 */
export function shouldNotifyUpdate(from: string | null, to: string, all: ChangelogSection[] = CHANGELOG): boolean {
  return sectionsSince(from, to, all).some((s) => s.notify && s.lines.some((l) => l.trim()));
}

export const CHANGELOG: ChangelogSection[] = parseChangelog(changelogMd);
