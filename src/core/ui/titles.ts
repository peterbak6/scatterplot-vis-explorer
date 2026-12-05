/** Short hover titles for option buttons, keyed by option value. Charts can pass their own per group. */
export const OPTION_TITLES: Record<string, string> = {
  linear: 'Linear scale',
  log: 'Log scale (values above 0 only)',
  sqrt: 'Square-root scale',
  points: 'One point per row',
  heatmap: 'Hexagons coloured by point count',
  clusters: 'DBSCAN density clusters',
  off: 'No correlation',
  pearson: 'Pearson r (linear)',
  spearman: 'Spearman ρ (ranks)',
};
