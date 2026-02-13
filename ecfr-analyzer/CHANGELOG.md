# eCFR Analyzer - Implementation Log

This document tracks the implementation of features as they're built.

---

## 2024-02-13: Adding Historical Version Support

### Goal
Enable fetching and comparing CFR regulations from different points in time using the eCFR versioner API.

### Discovery
Found that eCFR provides a versioner API:
- `GET /api/versioner/v1/titles` - List all titles with amendment dates
- `GET /api/versioner/v1/versions/title-{N}.json` - Version history per title
- `GET /api/versioner/v1/full/{YYYY-MM-DD}/title-{N}.xml` - **Full XML at any date**

### Implementation Steps

#### Step 1: Update ecfr.ts to support date parameter ✅
- [x] Add optional `date` parameter to `fetchTitleXml()`
- [x] Use versioner API when date provided, bulk API for latest
- [x] Add `fetchTitlesInfo()` to get title metadata with dates

**Changes to `src/lib/ecfr.ts`:**
```typescript
// Now supports: fetchTitleXml(titleNum, date?)
// - No date = bulk API (latest)
// - With date = versioner API (historical)

// New function to get title metadata:
fetchTitlesInfo() // Returns dates for all 50 titles
```

#### Step 2: Update sync API to accept date parameter ✅
- [x] Modify `/api/sync/route.ts` to accept optional `date` in request body
- [x] Pass date through to `fetchTitleXml()`
- [x] Update progress messages to show date being fetched

**Changes to `src/app/api/sync/route.ts`:**
```typescript
// Request body now accepts:
{ agencies: string[], date?: string }  // date is YYYY-MM-DD

// Progress messages now show the date being fetched
```

#### Step 3: Update database to store CFR date ✅
- [x] Add `cfr_date` column to snapshots table
- [x] Migration for existing databases
- [x] Update `saveSnapshot()` to store date
- [x] Add `getAvailableDates()` function
- [x] Update historical query to sort by CFR date

**Changes to `src/lib/db.ts`:**
```typescript
// New column: cfr_date TEXT
// New function: getAvailableDates() -> string[]
// Historical metrics now sorted by COALESCE(cfr_date, synced_at)
```

#### Step 4: Update frontend with date picker ✅
- [x] Add date input field to sync controls
- [x] Pass selected date to sync API
- [x] Show CFR date in metrics table
- [x] Update historical chart to use CFR dates

**Changes to `src/app/page.tsx`:**
```typescript
// New state: selectedDate
// Date picker with min=1996-01-01, max=today
// Sync button shows selected date
// Passes date to /api/sync
```

**Changes to `src/components/charts.tsx`:**
```typescript
// MetricsTable now shows "CFR Date" column
// HistoryChart uses cfr_date for x-axis when available
```

### Result

Users can now:
1. Load agencies as before
2. Select a historical date (or leave empty for latest)
3. Sync regulations from that specific point in time
4. View and compare metrics across different dates
5. See historical trends by CFR date in the chart

### Usage Example

To compare EPA regulations between 2020 and today:
1. Load Agencies
2. Select "Environmental Protection Agency"
3. Set date to 2020-01-01, click Sync
4. Clear date (for latest), click Sync again
5. Click on EPA in the table to see the trend chart

---

## 2024-02-13: Sortable & Filterable Metrics Table

### Goal
Improve data exploration by adding sorting and filtering to the metrics table.

### Implementation

**Changes to `src/components/charts.tsx`:**
- Added state for `sortKey` (default: word_count) and `sortDir` (default: desc)
- Added `filter` state for text filtering
- Added `SortHeader` component with click-to-sort and direction indicators
- Table columns: Agency, CFR Date, Words, Sections, Avg Sentence, Words/Section, Checksum
- Filter searches both agency name and slug
- Memoized filtering and sorting for performance

### Result
- Click any column header to sort (ascending/descending)
- Type in filter box to search agencies by name
- Shows "X of Y agencies" count at bottom

---

## 2024-02-13: Large Title Handling Fix

### Problem
Title 40 (EPA) and Title 26 (IRS) exceeded JavaScript's string size limit, causing `RangeError: Invalid string length`.

### Solution

**Changes to `src/lib/ecfr.ts`:**
```typescript
const MAX_TITLE_SIZE = 500 * 1024 * 1024; // 500MB limit

// Stream download with size checking
const reader = res.body?.getReader();
let totalSize = 0;
while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  totalSize += value.length;
  if (totalSize > MAX_TITLE_SIZE) {
    reader.cancel();
    throw new Error(`Title too large`);
  }
  chunks.push(value);
}
```

### Result
- Large titles are gracefully skipped with a warning
- Sync continues for remaining agencies
- User sees warning message: "Title X too large (>500MB), skipping"

---

## 2024-02-13: Documentation

### Added
- Comprehensive README.md with:
  - Features list
  - Quick Start instructions
  - Usage guide with step-by-step flow
  - Architecture diagram
  - Data Sources table
  - Database schema
  - Full API Reference
  - Tech Stack
  - Known Limitations
  - Line count breakdown by file

