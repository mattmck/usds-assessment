"use client";

import { useState, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  Legend,
} from "recharts";

interface AgencyMetric {
  agency_slug: string;
  agency_name: string;
  word_count: number;
  section_count: number;
  checksum: string;
  avg_sentence_length: number;
  words_per_section: number;
  synced_at?: string;
  cfr_date?: string | null;
}

export function WordCountChart({ data }: { data: AgencyMetric[] }) {
  const chartData = data.slice(0, 15).map((d) => ({
    name: d.agency_name.length > 20 ? d.agency_name.slice(0, 20) + "..." : d.agency_name,
    words: d.word_count,
  }));

  return (
    <div className="bg-white rounded-lg shadow p-4">
      <h3 className="text-lg font-semibold mb-4">Word Count by Agency (Top 15)</h3>
      <ResponsiveContainer width="100%" height={400}>
        <BarChart data={chartData} layout="vertical" margin={{ left: 120 }}>
          <XAxis type="number" tickFormatter={(v) => (v / 1000).toFixed(0) + "k"} />
          <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} />
          <Tooltip formatter={(v: number | undefined) => v?.toLocaleString() + " words"} />
          <Bar dataKey="words" fill="#3b82f6" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HistoryChart({ data }: { data: AgencyMetric[] }) {
  if (data.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-4">
        <h3 className="text-lg font-semibold mb-4">Historical Trends</h3>
        <p className="text-gray-500 text-center py-8">Select an agency to view history</p>
      </div>
    );
  }

  const chartData = data.map((d) => ({
    date: d.cfr_date || d.synced_at?.slice(0, 10) || "",
    words: d.word_count,
    sections: d.section_count,
  }));

  return (
    <div className="bg-white rounded-lg shadow p-4">
      <h3 className="text-lg font-semibold mb-4">Historical Trends: {data[0]?.agency_name}</h3>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
          <YAxis yAxisId="left" tickFormatter={(v) => (v / 1000).toFixed(0) + "k"} />
          <YAxis yAxisId="right" orientation="right" />
          <Tooltip />
          <Legend />
          <Line yAxisId="left" type="monotone" dataKey="words" stroke="#3b82f6" name="Words" />
          <Line yAxisId="right" type="monotone" dataKey="sections" stroke="#10b981" name="Sections" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

type SortKey = "agency_name" | "cfr_date" | "word_count" | "section_count" | "avg_sentence_length" | "words_per_section";
type SortDir = "asc" | "desc";

export function MetricsTable({ data, onSelect }: { data: AgencyMetric[]; onSelect: (slug: string) => void }) {
  const [filter, setFilter] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("word_count");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const filteredAndSorted = useMemo(() => {
    let result = data;

    if (filter) {
      const lowerFilter = filter.toLowerCase();
      result = result.filter(
        (d) =>
          d.agency_name.toLowerCase().includes(lowerFilter) ||
          d.agency_slug.toLowerCase().includes(lowerFilter)
      );
    }

    result = [...result].sort((a, b) => {
      let aVal = a[sortKey];
      let bVal = b[sortKey];

      if (sortKey === "cfr_date") {
        aVal = a.cfr_date || "9999";
        bVal = b.cfr_date || "9999";
      }

      if (aVal == null) aVal = 0;
      if (bVal == null) bVal = 0;

      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortDir === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }

      return sortDir === "asc" ? Number(aVal) - Number(bVal) : Number(bVal) - Number(aVal);
    });

    return result;
  }, [data, filter, sortKey, sortDir]);

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  function SortHeader({ label, sortKeyName, align = "left" }: { label: string; sortKeyName: SortKey; align?: "left" | "right" }) {
    const isActive = sortKey === sortKeyName;
    return (
      <th
        className={`p-3 cursor-pointer hover:bg-gray-100 select-none ${align === "right" ? "text-right" : "text-left"}`}
        onClick={() => handleSort(sortKeyName)}
      >
        {label}
        <span className="ml-1 text-gray-400">
          {isActive ? (sortDir === "asc" ? "▲" : "▼") : ""}
        </span>
      </th>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow overflow-hidden">
      <div className="p-4 border-b flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">All Agency Metrics</h3>
        <input
          type="text"
          placeholder="Filter agencies..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-64"
        />
      </div>
      <div className="overflow-x-auto max-h-96">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              <SortHeader label="Agency" sortKeyName="agency_name" />
              <SortHeader label="CFR Date" sortKeyName="cfr_date" />
              <SortHeader label="Words" sortKeyName="word_count" align="right" />
              <SortHeader label="Sections" sortKeyName="section_count" align="right" />
              <SortHeader label="Avg Sentence" sortKeyName="avg_sentence_length" align="right" />
              <SortHeader label="Words/Section" sortKeyName="words_per_section" align="right" />
              <th className="text-left p-3">Checksum</th>
            </tr>
          </thead>
          <tbody>
            {filteredAndSorted.map((d) => (
              <tr
                key={d.agency_slug}
                className="border-t hover:bg-blue-50 cursor-pointer"
                onClick={() => onSelect(d.agency_slug)}
              >
                <td className="p-3 font-medium">{d.agency_name}</td>
                <td className="p-3 text-gray-600">{d.cfr_date || "Latest"}</td>
                <td className="p-3 text-right">{d.word_count.toLocaleString()}</td>
                <td className="p-3 text-right">{d.section_count.toLocaleString()}</td>
                <td className="p-3 text-right">{d.avg_sentence_length}</td>
                <td className="p-3 text-right">{d.words_per_section}</td>
                <td className="p-3 font-mono text-xs text-gray-500">{d.checksum}</td>
              </tr>
            ))}
            {filteredAndSorted.length === 0 && (
              <tr>
                <td colSpan={7} className="p-4 text-center text-gray-500">
                  No agencies match your filter
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="p-2 border-t text-sm text-gray-500 text-right">
        {filteredAndSorted.length} of {data.length} agencies
      </div>
    </div>
  );
}
