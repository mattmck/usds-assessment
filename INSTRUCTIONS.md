# Agent Instructions

## Project Goal
Create a simple website to analyze Federal Regulations from the eCFR to provide digestible and actionable insights for potential deregulation efforts.

## Core Requirements
1.  **Data Acquisition & Storage:**
    *   Download the current eCFR data from the public API at `https://www.ecfr.gov/`.
    *   Store this data server-side (SQLite).
2.  **API Development:**
    *   Create APIs to retrieve the stored eCFR data.
3.  **Frontend UI & Analysis:**
    *   Create a web-based UI to present the analysis.
    *   The UI must display the following metrics:
        *   Word count per agency.
        *   Historical changes over time.
        *   A checksum for each agency.
        *   At least one custom metric.
4.  **Deployment:**
    *   Local-first approach (runs with `npm run dev`).

## Implementation Status

### Completed Features
- [x] Agency list bootstrap from eCFR API
- [x] Selective agency sync (choose which agencies to download)
- [x] Word count per agency
- [x] SHA-256 checksum per agency
- [x] Section count per agency
- [x] Average sentence length (custom metric)
- [x] Words per section / regulation density (custom metric)
- [x] Historical version support via date picker
- [x] Real-time progress bar with Server-Sent Events
- [x] Bar chart visualization (top 15 agencies by word count)
- [x] Line chart for historical trends
- [x] Sortable metrics table

### Data Sources Used
- Agencies: `https://www.ecfr.gov/api/admin/v1/agencies.json`
- Latest XML: `https://www.govinfo.gov/bulkdata/ECFR/title-{N}/ECFR-title{N}.xml`
- Historical XML: `https://www.ecfr.gov/api/versioner/v1/full/{date}/title-{N}.xml`

## Constraints & Notes
*   Keep the solution lightweight and focused.
*   The entire submission should be under 1200 lines of code (excluding tests and auto-generated files).
*   **Current: 985 lines**
*   AI can be used, but its use must be documented and explained.
