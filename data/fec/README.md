# FEC Bulk Inputs

Download the official 2023–2024 bulk files from:

- https://www.fec.gov/data/browse-data/?tab=spending

Place the extracted files in this directory with these names:

- `oppexp24.txt` or `oppexp24.csv`
- `oppexp_header_file.csv`
- `cm24.txt` or `cm24.csv` (optional but recommended)
- `cm_header_file.csv` (required if `cm24.*` is used)

Then run:

```powershell
npm.cmd run process:spending
```

The script streams the operating expenditures file, filters to the configured presidential
committees, aggregates spending by payee state, and writes:

- `src/data/campaignSpending2024.json`
