# eCFR Analyzer

A lightweight web app to analyze Federal Regulations from the [eCFR](https://www.ecfr.gov/) (Electronic Code of Federal Regulations).

## Features

- **Agency metrics**: Word count, section count, checksum (SHA-256)
- **Custom metrics**: Average sentence length, words per section (regulation density)
- **Historical versions**: Fetch regulations from any date back to 1996
- **Selective sync**: Choose which agencies to download
- **Real-time progress**: Streaming progress bar during sync
- **Interactive table**: Sortable columns, text filtering
- **Visualizations**: Bar chart (top agencies), line chart (historical trends)

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

Then open http://localhost:3000

## Usage

1. **Load Agencies** - Click to fetch the list of ~270 federal agencies from eCFR
2. **Select Agencies** - Check the agencies you want to analyze (or use Select All)
3. **Pick a Date** (optional) - Choose a historical date, or leave empty for latest
4. **Sync Selected** - Download and analyze the selected agencies

### Viewing Results

- **Summary cards** - Total agencies, words, sections, avg sentence length
- **Bar chart** - Top 15 agencies by word count
- **Metrics table** - Click column headers to sort, use filter box to search
- **Historical chart** - Click any agency row to see its trends over time

## Architecture

```
src/
├── app/
│   ├── page.tsx              # Main dashboard UI
│   ├── layout.tsx            # App shell
│   └── api/
│       ├── agencies/route.ts # GET - fetch agency list
│       ├── sync/route.ts     # POST - sync regulations (SSE streaming)
│       └── metrics/route.ts  # GET - retrieve stored metrics
├── lib/
│   ├── db.ts                 # SQLite database layer
│   ├── ecfr.ts               # eCFR API client
│   └── metrics.ts            # Metric calculations
└── components/
    └── charts.tsx            # Recharts visualizations
```

## Data Sources

| Endpoint | Description |
|----------|-------------|
| `ecfr.gov/api/admin/v1/agencies.json` | Agency list with CFR references |
| `govinfo.gov/bulkdata/ECFR/title-{N}/...` | Latest title XML (bulk) |
| `ecfr.gov/api/versioner/v1/full/{date}/title-{N}.xml` | Historical title XML |

## Database

SQLite database stored in `data/ecfr.db` with the following schema:

```sql
CREATE TABLE snapshots (
  id INTEGER PRIMARY KEY,
  synced_at TEXT NOT NULL,      -- When sync was performed
  cfr_date TEXT,                -- CFR date fetched (null = latest)
  agency_slug TEXT NOT NULL,
  agency_name TEXT NOT NULL,
  word_count INTEGER,
  section_count INTEGER,
  checksum TEXT,                -- SHA-256 of text content
  avg_sentence_length REAL,
  words_per_section REAL
);
```

## API Reference

### GET /api/agencies
Returns list of all federal agencies with their CFR references.

### POST /api/sync
Syncs selected agencies. Returns Server-Sent Events for progress.

**Request body:**
```json
{
  "agencies": ["epa", "fda", "sec"],
  "date": "2020-01-01"  // optional
}
```

**SSE events:**
- `status` - Status message
- `progress` - Download/save progress with percent
- `warning` - Non-fatal error (e.g., skipped title)
- `complete` - Sync finished
- `error` - Fatal error

### GET /api/metrics
Returns stored metrics.

**Query params:**
- `type=latest` (default) - Latest metrics per agency
- `type=history&agency={slug}` - Historical data for one agency

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Database**: SQLite (better-sqlite3)
- **Charts**: Recharts
- **Styling**: Tailwind CSS v4
- **XML Parsing**: fast-xml-parser

## Known Limitations

- **Large titles**: Title 40 (EPA) and Title 26 (IRS) are very large and may timeout or be skipped
- **Memory**: Parsing large XML files requires significant memory
- **Rate limiting**: eCFR API may rate limit aggressive requests

## Development

```bash
# Run dev server
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

## Line Count

| File | Lines |
|------|------:|
| page.tsx | 355 |
| charts.tsx | 207 |
| sync/route.ts | 164 |
| ecfr.ts | 181 |
| db.ts | 101 |
| metrics.ts | 32 |
| metrics/route.ts | 24 |
| agencies/route.ts | 15 |
| layout.tsx | 15 |
| **Total** | **~1,094** |

## License

MIT
