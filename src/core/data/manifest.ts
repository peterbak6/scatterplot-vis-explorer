import type {ColumnMeta} from './types.ts';

/** One entry of public/data/manifest.json. Chart-agnostic; chart-specific defaults live under `defaults`. */
export interface DatasetEntry {
  id: string;
  title: string;
  status: 'ready' | 'planned';
  file?: string;
  format?: 'csv' | 'tsv' | 'json';
  description?: string;
  source?: string;
  sourceUrl?: string;
  attribution?: string;
  license?: string;
  note?: string;
  /** Identity column: names each row and links rows of the same item across panels. */
  idColumn?: string;
  columns?: Record<string, ColumnMeta>;
  /** Suggested starting encodings, keyed by chart then channel. */
  defaults?: Record<string, Record<string, string | null>>;
}
