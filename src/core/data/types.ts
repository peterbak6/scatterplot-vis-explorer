/**
 * Chart-agnostic, columnar table model.
 * Every chart (scatterplot, parallel coordinates, ...) reads data only through these types.
 */

export type ColumnKind = 'quantitative' | 'categorical';

interface ColumnBase {
  id: string;
  label: string;
  unit?: string;
  description?: string;
  /** Rows with no usable value. Missing is never treated as zero. */
  missing: number;
}

export interface QuantitativeColumn extends ColumnBase {
  kind: 'quantitative';
  /** One value per row; NaN marks a missing value. */
  values: Float64Array;
  extent: [number, number];
  /** Smallest strictly positive value (for log-scale availability), or NaN. */
  minPositive: number;
  distinct: number;
  integer: boolean;
}

export interface CategoricalColumn extends ColumnBase {
  kind: 'categorical';
  /** One code per row into `categories`; -1 marks a missing value. */
  codes: Int32Array;
  /** Category labels ordered by frequency (most frequent first). */
  categories: string[];
  counts: number[];
}

export type Column = QuantitativeColumn | CategoricalColumn;

export interface Table {
  rowCount: number;
  columns: Column[];
  byId: Map<string, Column>;
  /**
   * Identity column (e.g. institution, patient id): names a row in tooltips and links rows that
   * describe the same item (the same university in two years). Not offered as an encoding.
   */
  idColumn?: string;
}

/** Optional per-column metadata supplied by the dataset description. */
export interface ColumnMeta {
  label?: string;
  kind?: ColumnKind;
  unit?: string;
  description?: string;
  /** Category order for ordinal columns (e.g. none, low, moderate, high); unlisted values follow by frequency. */
  order?: string[];
  /** Exclude from encodings (identifiers, free text). */
  hidden?: boolean;
}
