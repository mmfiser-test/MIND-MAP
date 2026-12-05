/**
 * Rozpoznání souboru podle prostředí (v1.1.0):
 *  - ostrá verze otevírá jen ostré soubory; testovací soubor odmítne srozumitelnou hláškou,
 *  - testovací verze otevírá testovací soubory a ostrý soubor jen jako KOPII
 *    (nezapamatuje si ho a uloží vždy do nového testovacího souboru).
 */
import { EnvelopeFormatError, parseEnvelope, type Envelope } from '../crypto/envelope';
import { IS_TEST, PRODUCTION_NAMES, TEST_NAMES } from '../env';

export const TEST_FILE_IN_PRODUCTION_MSG =
  'Tento soubor pochází z testovací verze aplikace. V ostré verzi ho nelze otevřít – skutečná data ukládejte a otevírejte jen v ostré verzi.';

export interface ParsedMapFile {
  env: Envelope;
  /** Testovací verze otevřela soubor z ostré verze – jen jako kopii. */
  productionCopy: boolean;
}

function formatOf(text: string): string | null {
  try {
    const obj: unknown = JSON.parse(text.trim().replace(/^\uFEFF/, ''));
    return obj && typeof obj === 'object' && typeof (obj as { format?: unknown }).format === 'string' ? (obj as { format: string }).format : null;
  } catch {
    return null;
  }
}

export function parseMapFile(text: string, isTest: boolean = IS_TEST): ParsedMapFile {
  const format = formatOf(text);
  if (!isTest) {
    if (format === TEST_NAMES.fileFormat) throw new EnvelopeFormatError(TEST_FILE_IN_PRODUCTION_MSG);
    return { env: parseEnvelope(text, PRODUCTION_NAMES.fileFormat), productionCopy: false };
  }
  if (format === PRODUCTION_NAMES.fileFormat) return { env: parseEnvelope(text, PRODUCTION_NAMES.fileFormat), productionCopy: true };
  return { env: parseEnvelope(text, TEST_NAMES.fileFormat), productionCopy: false };
}

/** Smí testovací verze zapisovat do souboru tohoto jména? */
export function isTestFileName(name: string): boolean {
  return name.toLowerCase().endsWith(TEST_NAMES.saveExt);
}
