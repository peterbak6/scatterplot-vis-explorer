import * as d3 from 'd3';
import {inferTable, type RawRecord} from './infer.ts';
import type {DatasetEntry} from './manifest.ts';
import type {Table} from './types.ts';

const base = () => (import.meta as unknown as {env?: {BASE_URL?: string}}).env?.BASE_URL ?? './';

export async function loadManifest(): Promise<DatasetEntry[]> {
  const res = await fetch(`${base()}data/manifest.json`);
  if (!res.ok) throw new Error(`manifest.json: HTTP ${res.status}`);
  return res.json();
}

/** Parses dataset text by format; kept separate from fetching so it can be tested and reused. */
export function parseRecords(text: string, format: DatasetEntry['format'] = 'csv'): RawRecord[] {
  if (format === 'json') {
    const json = JSON.parse(text);
    const rows = Array.isArray(json) ? json : json.rows ?? json.data;
    if (!Array.isArray(rows)) throw new Error('JSON dataset must be an array of records (or {rows: [...]})');
    return rows as RawRecord[];
  }
  return (format === 'tsv' ? d3.tsvParse(text) : d3.csvParse(text)) as unknown as RawRecord[];
}

export async function loadDataset(entry: DatasetEntry): Promise<Table> {
  if (!entry.file) throw new Error('no file');
  const res = await fetch(`${base()}data/${entry.file}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const records = parseRecords(await res.text(), entry.format ?? (entry.file.endsWith('.json') ? 'json' : entry.file.endsWith('.tsv') ? 'tsv' : 'csv'));
  return inferTable(records, entry.columns, entry.idColumn);
}
