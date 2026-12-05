/**
 * Přehled změn přibalený do aplikace z CHANGELOG.md při sestavení
 * (funguje offline, žádný síťový požadavek).
 */
import changelogMd from '../../CHANGELOG.md?raw';

export interface ChangelogSection {
  version: string;
  title: string;
  /** Řádky markdownu (odstavce, **tučné** nadpisy, odrážky). */
  lines: string[];
}

const HEAD = /^## v(\d+\.\d+\.\d+)\s*(?:[–-]\s*(.*))?$/;

export function parseChangelog(md: string): ChangelogSection[] {
  const out: ChangelogSection[] = [];
  let cur: ChangelogSection | null = null;
  for (const line of md.split(/\r?\n/)) {
    const m = HEAD.exec(line.trim());
    if (m) {
      cur = { version: m[1]!, title: (m[2] ?? '').trim(), lines: [] };
      out.push(cur);
    } else if (line.startsWith('## ')) {
      cur = null;
    } else if (cur) {
      cur.lines.push(line);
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

export const CHANGELOG: ChangelogSection[] = parseChangelog(changelogMd);
