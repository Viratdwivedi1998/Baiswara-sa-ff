import { SalesRecord, SCHEMA_LIMITS, SolarConnectionType, SolarRoofType } from '../types';

const META_PREFIX_REGEX =
  /^\[(On-Grid|Off-Grid|Hybrid)\s*\|\s*(RCC|Tin Shed|Ground)(?:\s*\|\s*FU:(\d{4}-\d{2}-\d{2}))?\]\s*/;

export interface ParsedSolarLeadMeta {
  connectionType: SolarConnectionType;
  roofType: SolarRoofType;
  nextFollowUpDate: string;
  cleanNotes: string;
}

/**
 * Encodes structured solar project fields (Connection Type, Roof Type, Next Follow-up Date)
 * compactly into the `notes` string so Firestore documents stay 100% compliant with existing
 * hardened `firestore.rules` (`hasOnly` + `notes.size() <= 300`).
 */
export function encodeSolarMetaIntoNotes(
  rawNotes: string,
  meta: {
    connectionType?: SolarConnectionType;
    roofType?: SolarRoofType;
    nextFollowUpDate?: string;
  }
): string {
  const stripped = (rawNotes || '').replace(META_PREFIX_REGEX, '').trim();
  const conn: SolarConnectionType = meta.connectionType ?? 'On-Grid';
  const roof: SolarRoofType = meta.roofType ?? 'RCC';
  const fuValid =
    meta.nextFollowUpDate && SCHEMA_LIMITS.DATE_KEY_PATTERN.test(meta.nextFollowUpDate)
      ? meta.nextFollowUpDate
      : '';

  const tag = fuValid ? `[${conn} | ${roof} | FU:${fuValid}]` : `[${conn} | ${roof}]`;
  const combined = stripped ? `${tag} ${stripped}` : tag;
  return combined.slice(0, SCHEMA_LIMITS.SALES_NOTE_MAX);
}

/**
 * Reads structured solar metadata from either direct fields on SalesRecord
 * or the compact tag prefix stored in `notes`.
 */
export function extractSolarLeadMeta(record: Pick<SalesRecord, 'notes' | 'connectionType' | 'roofType' | 'nextFollowUpDate'>): ParsedSolarLeadMeta {
  const raw = record.notes || '';
  const match = raw.match(META_PREFIX_REGEX);

  const parsedConn = (match?.[1] as SolarConnectionType | undefined) ?? undefined;
  const parsedRoof = (match?.[2] as SolarRoofType | undefined) ?? undefined;
  const parsedFu = match?.[3] ?? '';
  const cleanNotes = raw.replace(META_PREFIX_REGEX, '').trim();

  return {
    connectionType: record.connectionType ?? parsedConn ?? 'On-Grid',
    roofType: record.roofType ?? parsedRoof ?? 'RCC',
    nextFollowUpDate: record.nextFollowUpDate ?? parsedFu ?? '',
    cleanNotes,
  };
}

/**
 * Returns a YYYY-MM-DD date string offset by `daysAhead` from today (can be negative).
 */
export function getFutureDateKey(daysAhead: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysAhead);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function translateSolarSpec(val: SolarConnectionType | SolarRoofType, lang: 'en' | 'hi'): string {
  if (lang === 'en') return val;
  const map: Record<SolarConnectionType | SolarRoofType, string> = {
    'On-Grid': 'ऑन-ग्रिड',
    'Off-Grid': 'ऑफ-ग्रिड',
    Hybrid: 'हाइब्रिड',
    RCC: 'आरसीसी छत',
    'Tin Shed': 'टिन शेड',
    Ground: 'ग्राउंड माउंट',
  };
  return map[val] ?? val;
}
