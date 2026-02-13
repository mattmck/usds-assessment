"use client";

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
          <Tooltip formatter={(v: number) => v.toLocaleString() + " words"} />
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

export function MetricsTable({ data, onSelect }: { data: AgencyMetric[]; onSelect: (slug: string) => void }) {
  return (
    <div className="bg-white rounded-lg shadow overflow-hidden">
      <h3 className="text-lg font-semibold p-4 border-b">All Agency Metrics</h3>
      <div className="overflow-x-auto max-h-96">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              <th className="text-left p-3">Agency</th>
              <th className="text-left p-3">CFR Date</th>
              <th className="text-right p-3">Words</th>
              <th className="text-right p-3">Sections</th>
              <th className="text-right p-3">Avg Sentence</th>
              <th className="text-right p-3">Words/Section</th>
              <th className="text-left p-3">Checksum</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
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
          </tbody>
        </table>
      </div>
    </div>
  );
}
