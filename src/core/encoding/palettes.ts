import * as d3 from 'd3';

export interface CategoricalPalette { id: string; label: string; colors: readonly string[] }
export interface SequentialPalette { id: string; label: string; interpolate: (t: number) => string }

/** ColorBrewer qualitative schemes (Harrower & Brewer). Colours repeat when categories outnumber them. */
export const CATEGORICAL_PALETTES: CategoricalPalette[] = [
  {id: 'dark2', label: 'Dark2', colors: d3.schemeDark2},
  {id: 'set1', label: 'Set1', colors: d3.schemeSet1},
  {id: 'set2', label: 'Set2', colors: d3.schemeSet2},
  {id: 'set3', label: 'Set3', colors: d3.schemeSet3},
  {id: 'paired', label: 'Paired', colors: d3.schemePaired},
  {id: 'accent', label: 'Accent', colors: d3.schemeAccent},
  {id: 'pastel1', label: 'Pastel1', colors: d3.schemePastel1},
  {id: 'pastel2', label: 'Pastel2', colors: d3.schemePastel2},
];

/**
 * Fixed colours for cluster ids. Cluster numbers carry no meaning, so there is no palette choice:
 * Dark2 then Set1 (without its pale yellow) gives 16 distinct hues before repeating.
 */
export const CLUSTER_COLORS: readonly string[] = [...d3.schemeDark2, ...d3.schemeSet1.filter(c => c !== '#ffff33')];

/** Colour for index i of a palette, repeating when the palette runs out. */
export const cycle = (colors: readonly string[], i: number) => colors[((i % colors.length) + colors.length) % colors.length];

export const SEQUENTIAL_PALETTES: SequentialPalette[] = [
  {id: 'oranges', label: 'Oranges', interpolate: t => d3.interpolateOranges(0.12 + 0.88 * t)},
  {id: 'viridis', label: 'Viridis', interpolate: t => d3.interpolateViridis(1 - t)},
  {id: 'blues', label: 'Blues', interpolate: t => d3.interpolateBlues(0.12 + 0.88 * t)},
  {id: 'greys', label: 'Greys', interpolate: t => d3.interpolateGreys(0.1 + 0.85 * t)},
];

export const NEUTRAL = '#827c76';
export const MUTED = '#cfc9c2';

export const categoricalPalette = (id: string) => CATEGORICAL_PALETTES.find(p => p.id === id) ?? CATEGORICAL_PALETTES[0];
export const sequentialPalette = (id: string) => SEQUENTIAL_PALETTES.find(p => p.id === id) ?? SEQUENTIAL_PALETTES[0];
