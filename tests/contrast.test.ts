import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROJECT_PALETTE, contrastText } from '../src/model/labels';

/** Relativní jas podle WCAG 2.1. */
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}
const ratio = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};
const hex = (c: string) => (c.startsWith('#') ? c : c === 'white' ? '#ffffff' : '#000000');

describe('čitelnost 20 barev projektů', () => {
  it('text na výplni projektu má kontrast aspoň 3 : 1 (velký tučný název)', () => {
    const report = PROJECT_PALETTE.map((c) => ({ name: c.name, r: ratio(c.hex, hex(contrastText(c.hex))) }));
    const weak = report.filter((x) => x.r < 3);
    expect(weak).toEqual([]);
  });

  it('projekt je na světlém i tmavém pozadí plochy odlišitelný (kontrast aspoň 1,5 : 1 vůči ploše)', () => {
    const light = '#f3f4f7';
    const dark = '#15171d';
    const weak = PROJECT_PALETTE.filter((c) => ratio(c.hex, light) < 1.5 || ratio(c.hex, dark) < 1.5).map((c) => c.name);
    expect(weak).toEqual([]);
  });
});

/* ===== v1.2.0 – Barevné uzly podle projektu ===== */

const TINT_CSS = readFileSync(join(__dirname, '..', 'src', 'styles', 'tint.css'), 'utf8');
const APP_CSS = readFileSync(join(__dirname, '..', 'src', 'styles', 'app.css'), 'utf8');

/** Hodnota proměnné ze zadaného bloku CSS (první výskyt po selektoru). */
function cssVar(css: string, selector: string, name: string): string {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`Chybí blok ${selector}`);
  const block = css.slice(start, css.indexOf('}', start));
  const m = new RegExp(`${name}:\s*([^;]+);`).exec(block);
  if (!m) throw new Error(`Chybí ${name} v ${selector}`);
  return m[1]!.trim();
}
const pct = (v: string) => parseFloat(v) / 100;
/** color-mix(in srgb, a p, b) – lineární smíchání složek sRGB. */
function mix(a: string, p: number, b: string): string {
  const na = parseInt(a.slice(1), 16);
  const nb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((na >> s) & 255) * p + ((nb >> s) & 255) * (1 - p));
  return '#' + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('');
}

const THEMES = [
  { name: 'světlý', root: ':root', vars: ':root' },
  { name: 'tmavý', root: ":root[data-theme='dark']", vars: ":root[data-theme='dark']" },
] as const;

describe('barevné uzly podle projektu – kontrast', () => {
  for (const th of THEMES) {
    const tint = pct(cssVar(TINT_CSS, th.root, '--tint-bg'));
    const finished = pct(cssVar(TINT_CSS, th.root, '--tint-finished'));
    const taskBg = cssVar(APP_CSS, th.vars, '--task-bg');
    const text = cssVar(APP_CSS, th.vars, '--text');
    const muted = cssVar(APP_CSS, th.vars, '--text-3');
    const surface2 = cssVar(APP_CSS, th.vars, '--surface-2');

    it(`${th.name} režim: průhlednost v dohodnutém rozsahu`, () => {
      if (th.name === 'světlý') {
        expect(tint).toBeGreaterThanOrEqual(0.12);
        expect(tint).toBeLessThanOrEqual(0.18);
      } else {
        expect(tint).toBeGreaterThanOrEqual(0.2);
        expect(tint).toBeLessThanOrEqual(0.28);
      }
      expect(finished).toBeLessThanOrEqual(0.08);
    });

    it(`${th.name} režim: text na podbarveném úkolu a milníku splní WCAG AA (4,5 : 1) pro všech 20 barev`, () => {
      const weak = PROJECT_PALETTE.map((c) => ({ name: c.name, r: ratio(text, mix(c.hex, tint, taskBg)) })).filter((x) => x.r < 4.5);
      expect(weak).toEqual([]);
    });

    it(`${th.name} režim: hotové a zrušené zůstávají potlačené stejně jako bez barvy`, () => {
      const today = ratio(muted, surface2);
      for (const c of PROJECT_PALETTE) {
        const bg = mix(c.hex, finished, surface2);
        // text hotového úkolu je čitelný stejně jako dnes (odchylka nejvýš 5 %)
        expect(ratio(muted, bg)).toBeGreaterThan(today * 0.95);
        // a pozadí se od dnešního téměř neliší (je vidět, že jde o hotový úkol)
        expect(ratio(bg, surface2)).toBeLessThan(1.12);
      }
    });
  }
});
