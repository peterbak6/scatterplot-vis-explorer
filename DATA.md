# Data

Raw files go in `data/` (unedited, as downloaded). `python3 scripts/prepare_data.py` writes the files the app loads
into `public/data/` (format repairs only, values unchanged); they are listed in `public/data/manifest.json`.

## Manifest entry
```json
{
  "id": "cars",
  "title": "Cars · 1970–82",
  "status": "ready",
  "file": "cars.csv",
  "format": "csv",
  "description": "…", "source": "…", "sourceUrl": "https://…", "attribution": "…", "license": "…",
  "label": "name",
  "columns": {
    "name": {"hidden": true},
    "cylinders": {"label": "Cylinders"},
    "weight": {"label": "Weight", "unit": "lb"},
    "zip": {"kind": "categorical"},
    "alcohol": {"order": ["none", "low", "moderate", "high"]}
  },
  "defaults": {"scatterplot": {"x": "weight", "y": "mpg", "color": "origin", "size": null}}
}
```
- `label` names the column shown as the tooltip title (it is not offered as an encoding).
- Column kinds are inferred (numeric when ≥ 98 % of non-missing values parse as numbers); `columns.<id>.kind` overrides.
- Missing values (`""`, `NA`, `null`, `-`, `?`…) stay missing and are reported, never treated as zero.
- `status: "planned"` lists a dataset as not yet prepared.

## Datasets
| id | Rows | Source | Notes |
| --- | --- | --- | --- |
| cwur | 2,200 | [Kaggle · World University Rankings](https://www.kaggle.com/datasets/mylesoneill/world-university-rankings), file `cwurData.csv` (Center for World University Rankings, 2012–2015) | Rank columns: 1 = best. Broad impact missing for 2012–13 (200 rows). Two rows had unescaped quotes in the institution name (repaired by the prepare script) |
| patients | 10,000 | [Kaggle · Global Patient Health Lifestyle Risk](https://www.kaggle.com/datasets/strsheraz/global-patient-health-lifestyle-risk), file `global_patient_health_lifestyle_risk_dataset.csv` | 22 countries, 2010–2024. Ordinal levels (smoking, alcohol, activity, medication, insurance) declared in the manifest |

Licences: not yet recorded. Check each Kaggle page and add `license` to the manifest entry.
