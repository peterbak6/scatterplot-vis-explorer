# Scatterplot Vis Explorer

A classroom exploration tool, the sibling of Map Vis Explorer and Time Vis Explorer.
Pick a dataset, map its columns to **x, y, color and size**, and explore with **pan, zoom and tooltips**,
a **hexbin density heatmap**, and **DBSCAN clustering**.

```bash
npm install
npm run dev      # http://127.0.0.1:5173
npm test         # node --test, pure modules only
npm run build    # type-check + production build into dist/
```

Deployment: Cloudflare Pages, build command `npm run build`, output `dist/` (see `wrangler.jsonc`). CI (`.github/workflows/ci.yml`) runs tests and the build on every push to `main`.

- Design and interaction rules: [DESIGN.md](DESIGN.md)
- Code structure and how to add a chart (parallel coordinates next): [ARCHITECTURE.md](ARCHITECTURE.md)
- Datasets and how to add one: [DATA.md](DATA.md)

© 2026 Peter Bak · [VisualAnalytics](https://visualanalytics.co.il)
