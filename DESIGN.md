# Scatterplot Vis Explorer — design

## Principles (shared with Map / Time Vis Explorer)
- One page. A large chart dominates; a narrow left panel holds compact controls and schematic cards.
- Every choice redraws the same data. Settings persist across datasets whenever they still make sense.
- Options that do not apply are **visibly disabled with a reason and a way to enable them**, never silently changed or hidden.
- One pipeline, renderers only draw. Encodings, dropped rows and analytics parameters are stated in the title, subtitle, legend and tooltip.
- Missing is never zero: rows without x or y are not plotted and are counted in the subtitle; log axes drop (and count) values ≤ 0.
- Visual language: white, charcoal `#373335`, warm orange `#d94722` for active controls, muted context.

## Encodings
| Channel | Accepts | Default | Rules |
| --- | --- | --- | --- |
| X, Y | numeric | dataset suggestion, else first numeric columns | Linear or Log; Log disabled when the column reaches 0 or below |
| Color | categorical, or numeric with ≤ 12 distinct integers | dataset suggestion, else first categorical column with 2–12 groups | ColorBrewer qualitative palette chosen right under the column; colours repeat when categories outnumber them (legend highlight still isolates one category). Ordinal columns keep their declared order. Disabled for Heatmap and Clusters |
| Size | non-negative numeric | Fixed | Area ∝ value (√ scale); large marks drawn first. Disabled for Heatmap |
| Facet | categorical, or numeric with ≤ 12 distinct integers; ≤ 64 groups | None (never automatic) | Small multiples: one equally sized panel per category (missing values get their own panel), **shared axes**, linked zoom/pan, y axis on the first column. Works with every display: heatmap colour scale is shared across panels; DBSCAN runs within each panel (clusters are numbered across panels) |

## Display as
- **Points** — canvas circles; radius and opacity sliders.
- **Heatmap** — screen-space hexagons (radius in px) coloured by count (linear / √ / log). The grid is fixed to the data while panning and keeps its on-screen size while zooming, so zooming in reveals finer structure.
- **Clusters** — DBSCAN with ε in pixels at 1× zoom and a minimum number of points (incl. the point itself). Points are coloured by cluster id from a fixed set of 16 hues (no palette choice: cluster numbers carry no meaning), repeating when there are more clusters; noise is muted; clusters of ≥ 1 % of points are outlined by their convex hull and labelled.
- **Interaction** — scroll / pinch to zoom, drag to pan, double-click or "Reset zoom" to reset. Hover shows the row (id, x, y, color, size, facet, cluster) or the hexagon (count, share, covered range) in a tooltip **docked at the top centre** of the chart (it stays visible while scrolling facet grids and never jumps with the pointer). Legend entries are multi-select highlights.
- **Identity linking** — each dataset declares an id column (institution, patient id). Hovering a point rings every other row of the same item with a dashed accent ring: the same university in the other year's panel, or its second point in an unfaceted chart. The tooltip says where else it appears.

## Deliberately absent (for now)
Brushing / selection, linked views, regression lines, marginal distributions, export.
