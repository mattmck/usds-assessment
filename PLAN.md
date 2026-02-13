# eCFR Analyzer - Implementation Plan

## Status: IMPLEMENTED

A lightweight, local-first web app to analyze Federal Regulations from eCFR.

## Architecture

**Single Next.js app** - API routes for backend, React for frontend. SQLite for local storage.

```
ecfr-analyzer/
├── src/
│   ├── app/
│   │   ├── page.tsx              # Dashboard UI with date picker
│   │   ├── layout.tsx            # App shell
│   │   └── api/
│   │       ├── agencies/route.ts # Bootstrap agency list
│   │       ├── sync/route.ts     # Fetch & process eCFR data (streaming)
│   │       └── metrics/route.ts  # Return computed metrics
│   ├── lib/
│   │   ├── db.ts                 # SQLite setup & queries
│   │   ├── ecfr.ts               # eCFR API client (supports historical dates)
│   │   └── metrics.ts            # Metric calculations
│   └── components/
│       └── charts.tsx            # Recharts visualizations
├── package.json
├── CHANGELOG.md                  # Implementation log
└── data/                         # SQLite DB file (gitignored)
```

**Total: 985 lines of code** (under 1,200 line limit)

## Features

- Word count per agency
- Checksum per agency (SHA-256)
- Section count per agency
- Average sentence length
- Words per section (regulation density)
- **Historical version support** - fetch regulations from any date back to 1996
- Real-time progress bar during sync
- Agency selector with bootstrap step

## Data Sources

1. **Agencies**: `https://www.ecfr.gov/api/admin/v1/agencies.json`
2. **Title XML (latest)**: `https://www.govinfo.gov/bulkdata/ECFR/title-{N}/ECFR-title{N}.xml`
3. **Title XML (historical)**: `https://www.ecfr.gov/api/versioner/v1/full/{YYYY-MM-DD}/title-{N}.xml`

## How to Run

```bash
cd ecfr-analyzer
npm install
npm run dev
```

Then open http://localhost:3000:
1. Click "Load Agencies" to bootstrap
2. Select agencies to sync
3. Optionally pick a historical date
4. Click "Sync Selected" to fetch and analyze

## Technology Stack

- Next.js 16 with App Router
- TypeScript
- SQLite (better-sqlite3)
- Recharts for visualizations
- Tailwind CSS v4
- fast-xml-parser for XML processing
- Server-Sent Events for progress streaming
