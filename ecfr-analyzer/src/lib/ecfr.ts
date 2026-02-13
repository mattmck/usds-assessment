import { XMLParser } from "fast-xml-parser";

export interface Agency {
  name: string;
  short_name: string;
  slug: string;
  cfr_references: { title: number; chapter: string }[];
}

interface AgencyRaw {
  name: string;
  short_name?: string;
  slug: string;
  cfr_references?: { title: number; chapter: string }[];
  children?: AgencyRaw[];
}

export async function fetchAgencies(): Promise<Agency[]> {
  const res = await fetch("https://www.ecfr.gov/api/admin/v1/agencies.json");
  if (!res.ok) throw new Error(`Failed to fetch agencies: ${res.status}`);
  const data = await res.json();
  return flattenAgencies(data.agencies || []);
}

function flattenAgencies(agencies: AgencyRaw[]): Agency[] {
  const result: Agency[] = [];
  for (const agency of agencies) {
    if (agency.cfr_references && agency.cfr_references.length > 0) {
      result.push({
        name: agency.name,
        short_name: agency.short_name || agency.name,
        slug: agency.slug,
        cfr_references: agency.cfr_references,
      });
    }
    if (agency.children) {
      result.push(...flattenAgencies(agency.children));
    }
  }
  return result;
}

// Max size ~500MB to avoid JS string limits (Title 40 EPA is ~200MB)
const MAX_TITLE_SIZE = 500 * 1024 * 1024;

export async function fetchTitleXml(titleNum: number, date?: string): Promise<string> {
  let url: string;

  if (date) {
    // Use versioner API for historical data
    url = `https://www.ecfr.gov/api/versioner/v1/full/${date}/title-${titleNum}.xml`;
  } else {
    // Use bulk data for latest
    url = `https://www.govinfo.gov/bulkdata/ECFR/title-${titleNum}/ECFR-title${titleNum}.xml`;
  }

  const res = await fetch(url);
  if (!res.ok) {
    if (res.status === 404) return "";
    throw new Error(`Failed to fetch title ${titleNum}: ${res.status}`);
  }

  // Check content-length to avoid downloading huge files
  const contentLength = res.headers.get("content-length");
  if (contentLength && parseInt(contentLength) > MAX_TITLE_SIZE) {
    throw new Error(`Title ${titleNum} too large (${Math.round(parseInt(contentLength) / 1024 / 1024)}MB)`);
  }

  // Stream and check size as we go for servers that don't send content-length
  const reader = res.body?.getReader();
  if (!reader) return "";

  const chunks: Uint8Array[] = [];
  let totalSize = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    totalSize += value.length;
    if (totalSize > MAX_TITLE_SIZE) {
      reader.cancel();
      throw new Error(`Title ${titleNum} too large (>${Math.round(MAX_TITLE_SIZE / 1024 / 1024)}MB)`);
    }
    chunks.push(value);
  }

  const decoder = new TextDecoder();
  return chunks.map(chunk => decoder.decode(chunk, { stream: true })).join("") + decoder.decode();
}

export interface TitleInfo {
  number: number;
  name: string;
  latest_amended_on: string | null;
  latest_issue_date: string | null;
  up_to_date_as_of: string | null;
}

export async function fetchTitlesInfo(): Promise<TitleInfo[]> {
  const res = await fetch("https://www.ecfr.gov/api/versioner/v1/titles");
  if (!res.ok) throw new Error(`Failed to fetch titles: ${res.status}`);
  const data = await res.json();
  return data.titles || [];
}

export interface ParsedTitle {
  textContent: string;
  sectionCount: number;
  chapterMap: Map<string, { text: string; sections: number }>;
}

export function parseTitleXml(xml: string): ParsedTitle {
  if (!xml) return { textContent: "", sectionCount: 0, chapterMap: new Map() };

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    textNodeName: "#text",
  });

  const parsed = parser.parse(xml);
  const chapterMap = new Map<string, { text: string; sections: number }>();
  let totalText = "";
  let totalSections = 0;

  function extractText(node: unknown): string {
    if (typeof node === "string") return node + " ";
    if (typeof node === "number") return node.toString() + " ";
    if (Array.isArray(node)) return node.map(extractText).join("");
    if (typeof node === "object" && node !== null) {
      return Object.values(node).map(extractText).join("");
    }
    return "";
  }

  function countSections(node: unknown): number {
    let count = 0;
    if (typeof node === "object" && node !== null) {
      const obj = node as Record<string, unknown>;
      if (obj["@_TYPE"] === "SECTION" || obj["@_N"]?.toString().includes("§")) {
        count++;
      }
      for (const value of Object.values(obj)) {
        if (Array.isArray(value)) {
          count += value.reduce((sum, item) => sum + countSections(item), 0);
        } else if (typeof value === "object") {
          count += countSections(value);
        }
      }
    }
    return count;
  }

  function processChapters(node: unknown, currentChapter = "") {
    if (typeof node !== "object" || node === null) return;
    const obj = node as Record<string, unknown>;

    if (obj["@_TYPE"] === "CHAPTER") {
      currentChapter = (obj["@_N"] as string) || "";
    }

    if (currentChapter) {
      const text = extractText(node);
      const sections = countSections(node);
      const existing = chapterMap.get(currentChapter) || { text: "", sections: 0 };
      chapterMap.set(currentChapter, {
        text: existing.text + text,
        sections: existing.sections + sections,
      });
    }

    for (const value of Object.values(obj)) {
      if (Array.isArray(value)) {
        value.forEach((item) => processChapters(item, currentChapter));
      } else if (typeof value === "object") {
        processChapters(value, currentChapter);
      }
    }
  }

  processChapters(parsed);
  totalText = extractText(parsed);
  totalSections = countSections(parsed);

  return { textContent: totalText, sectionCount: totalSections, chapterMap };
}
