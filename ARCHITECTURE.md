# Architecture

```
src/
  core/                      chart-agnostic — reused by every chart
    data/       types.ts     columnar Table / Column model (Float64Array, Int32Array codes; NaN / -1 = missing)
                infer.ts     records → Table, kind inference, metadata overrides
                load.ts      manifest + CSV/TSV/JSON loading
                manifest.ts  dataset description type
    encoding/   channels.ts  ChannelDef + which columns fit a channel (with reasons) + resolve with fallbacks
                categories.ts categorical view of low-cardinality numeric columns
                scales.ts    unit scales (data → [0,1]), categorical colour with "Other", area-proportional size
                palettes.ts  categorical + sequential palettes
                format.ts    number formatting
    analytics/  correlation.ts Pearson, Spearman (average ranks for ties), least-squares line
    render/     canvas.ts    DPR-aware canvas, rAF redraw coalescing
                layers.ts    Layer<F> interface: one visual concern per layer, drawn in order
    ui/                      Choice / Group / ColumnSelect / Slider / Palettes, legends, tooltip, schematics
  charts/
    scatterplot/
      spec.ts                channels, settings (display: points | heatmap | clusters), resolve(): every availability rule in one place
      model.ts               Table + settings → unit-space positions, colours, radii, draw order (pure)
      analytics/             hexbin.ts, dbscan.ts (pure, tested)
      layers/                points, hexbins, clusters — paint precomputed geometry only
      useScatter.ts          memoised derivation chain
      ScatterplotView.tsx    canvas + SVG axes, zoom/pan, hover hit-testing
      ScatterControls.tsx, ScatterLegends.tsx, tooltip.ts
  App.tsx                    header, dataset picker, page layout
```

## Data flow
```
manifest → loadDataset → Table
Table + settings → resolve()        effective settings + reasons for disabled options
                 → buildModel()     unit positions [0,1], fills, radii, draw order    (on encoding change)
                 → basePositions()  pixels at 1× zoom                                 (on resize)
                 → dbscan()         cluster labels in base pixels                     (on ε / minPts / resize)
zoom transform   → hexbin()         bins in zoomed-content pixels                     (only when zoom scale changes)
                 → layers.draw()    every frame; nothing above is recomputed on pan
```
The zoom transform lives in a ref and frames are coalesced with `requestAnimationFrame`, so panning never re-renders React.
Hover uses a quadtree over base pixels (points) or a direct hex-cell lookup (bins).

## Rules of thumb
- **Pure first.** Data logic lives in plain functions with `node --test` tests; components only wire them up.
- **One resolve.** Availability rules and their user-facing reasons are decided once in `spec.ts`. UI reads `why.get('key:value')`.
- **Layers don't compute.** If a layer needs new data, add a step to the model or the analytics, not to the layer.
- **Core never imports from charts.**

## Parallel coordinates (next)
Reuses unchanged: `core/data`, `core/encoding` (channels, `unitScale`, categorical colour, palettes, formatting),
`core/render` (canvas, layers), `core/ui` (controls, legends, tooltip), the manifest and the page layout.
New in `charts/parallel/`:
- `spec.ts` — channels: an ordered list of numeric **axes** (multi-select), **color**; per-axis scale; resolve rules.
- `model.ts` — per axis a `unitScale`; per row one unit value per axis (same Float32Array pattern).
- `layers/` — polylines (batched by colour like points), axis-brush highlight.
- `View` — axis drag-to-reorder and brushing instead of zoom; the `Layer`/`Frame` pattern and rAF scheduler stay.
Dataset `defaults` take a `parallel` key next to `scatterplot`.
