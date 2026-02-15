"use client";

import { useState, useEffect } from "react";
import { WordCountChart, HistoryChart, MetricsTable } from "@/components/charts";

interface Agency {
  name: string;
  short_name: string;
  slug: string;
  cfr_references: { title: number; chapter: string }[];
}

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

interface SyncProgress {
  phase: "download" | "saving";
  current: number;
  total: number;
  message: string;
  percent: number;
}

export default function Dashboard() {
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [selectedAgencies, setSelectedAgencies] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [metrics, setMetrics] = useState<AgencyMetric[]>([]);
  const [history, setHistory] = useState<AgencyMetric[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState("");
  const [progress, setProgress] = useState<SyncProgress | null>(null);

  useEffect(() => {
    fetchMetrics();
  }, []);

  async function handleLoadAgencies() {
    setLoading(true);
    setSyncStatus("");
    try {
      const res = await fetch("/api/agencies");
      const data = await res.json();
      if (data.success) {
        setAgencies(data.data);
        setSyncStatus(`Loaded ${data.data.length} agencies. Select agencies and date to sync.`);
      } else {
        setSyncStatus(`Error: ${data.error}`);
      }
    } catch (err) {
      setSyncStatus(`Error: ${String(err)}`);
    } finally {
      setLoading(false);
    }
  }

  async function fetchMetrics() {
    try {
      const res = await fetch("/api/metrics");
      const data = await res.json();
      if (data.success) setMetrics(data.data);
    } catch (err) {
      console.error("Failed to fetch metrics:", err);
    }
  }

  async function handleSync() {
    if (selectedAgencies.length === 0) {
      setSyncStatus("Please select at least one agency to sync.");
      return;
    }
    setSyncing(true);
    setProgress(null);
    setSyncStatus("");

    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agencies: selectedAgencies,
          date: selectedDate || undefined,
        }),
      });

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));

              if (data.type === "progress") {
                setProgress({
                  phase: data.phase,
                  current: data.current,
                  total: data.total,
                  message: data.message,
                  percent: data.percent || 0,
                });
              } else if (data.type === "status") {
                setSyncStatus(data.message);
              } else if (data.type === "complete") {
                setSyncStatus(`Success! ${data.message}`);
                setProgress(null);
                fetchMetrics();
              } else if (data.type === "error") {
                setSyncStatus(`Error: ${data.message}`);
                setProgress(null);
              } else if (data.type === "warning") {
                console.warn(data.message);
              }
            } catch {
              // Skip malformed JSON
            }
          }
        }
      }
    } catch (err) {
      setSyncStatus(`Error: ${String(err)}`);
      setProgress(null);
    } finally {
      setSyncing(false);
    }
  }

  async function handleSelectAgency(slug: string) {
    try {
      const res = await fetch(`/api/metrics?type=history&agency=${slug}`);
      const data = await res.json();
      if (data.success) setHistory(data.data);
    } catch (err) {
      console.error("Failed to fetch history:", err);
    }
  }

  function toggleAgency(slug: string) {
    setSelectedAgencies((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  }

  function selectAll() {
    setSelectedAgencies(agencies.map((a) => a.slug));
  }

  function selectNone() {
    setSelectedAgencies([]);
  }

  const totalWords = metrics.reduce((sum, m) => sum + m.word_count, 0);
  const totalSections = metrics.reduce((sum, m) => sum + m.section_count, 0);
  const avgSentence = metrics.length > 0
    ? (metrics.reduce((sum, m) => sum + m.avg_sentence_length, 0) / metrics.length).toFixed(1)
    : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">eCFR Analyzer</h1>
        <p className="text-gray-600 mt-1">Federal Regulations Analysis Dashboard</p>
      </header>

      {/* Bootstrap & Sync Controls */}
      <div className="bg-white rounded-lg shadow p-4 mb-6">
        <h2 className="text-lg font-semibold mb-3">Data Sync</h2>

        <div className="flex flex-wrap items-center gap-3 mb-4">
          <button
            onClick={handleLoadAgencies}
            disabled={loading || syncing}
            className="bg-gray-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-gray-700 disabled:bg-gray-400"
          >
            {loading ? "Loading..." : "1. Load Agencies"}
          </button>

          {agencies.length > 0 && (
            <>
              <button
                onClick={selectAll}
                disabled={syncing}
                className="bg-gray-200 text-gray-700 px-3 py-2 rounded-lg text-sm hover:bg-gray-300 disabled:opacity-50"
              >
                Select All
              </button>
              <button
                onClick={selectNone}
                disabled={syncing}
                className="bg-gray-200 text-gray-700 px-3 py-2 rounded-lg text-sm hover:bg-gray-300 disabled:opacity-50"
              >
                Select None
              </button>
              <span className="text-sm text-gray-500">
                {selectedAgencies.length} of {agencies.length} selected
              </span>
            </>
          )}
        </div>

        {/* Date Picker */}
        {agencies.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 mb-4 p-3 bg-blue-50 rounded-lg">
            <label className="text-sm font-medium text-gray-700">CFR Date:</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              disabled={syncing}
              max={new Date().toISOString().split("T")[0]}
              min="1996-01-01"
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50"
            />
            <span className="text-sm text-gray-500">
              {selectedDate ? `Fetch regulations as of ${selectedDate}` : "Leave empty for latest"}
            </span>
            {selectedDate && (
              <button
                onClick={() => setSelectedDate("")}
                className="text-sm text-blue-600 hover:text-blue-800"
              >
                Clear
              </button>
            )}
          </div>
        )}

        {/* Sync Button */}
        {agencies.length > 0 && (
          <div className="mb-4">
            <button
              onClick={handleSync}
              disabled={syncing || selectedAgencies.length === 0}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed"
            >
              {syncing ? "Syncing..." : `2. Sync Selected${selectedDate ? ` (${selectedDate})` : " (Latest)"}`}
            </button>
          </div>
        )}

        {agencies.length > 0 && !syncing && (
          <div className="border rounded-lg max-h-48 overflow-y-auto p-2 bg-gray-50">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1">
              {agencies.map((agency) => (
                <label
                  key={agency.slug}
                  className="flex items-center gap-2 p-1 hover:bg-white rounded cursor-pointer text-sm"
                >
                  <input
                    type="checkbox"
                    checked={selectedAgencies.includes(agency.slug)}
                    onChange={() => toggleAgency(agency.slug)}
                    className="rounded"
                  />
                  <span className="truncate" title={agency.name}>
                    {agency.short_name || agency.name}
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Progress Bar */}
        {progress && (
          <div className="mt-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="font-medium text-gray-700">
                {progress.phase === "download" ? "Downloading CFR Titles" : "Saving Metrics"}
              </span>
              <span className="text-gray-500">
                {progress.current} / {progress.total} ({progress.percent}%)
              </span>
            </div>
            <div className="h-4 bg-gray-200 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ease-out ${
                  progress.phase === "download"
                    ? "bg-gradient-to-r from-blue-500 to-blue-600"
                    : "bg-gradient-to-r from-green-500 to-green-600"
                }`}
                style={{ width: `${progress.percent}%` }}
              />
            </div>
            <p className="text-sm text-gray-600 truncate">{progress.message}</p>
          </div>
        )}

        {syncStatus && !progress && (
          <p className={`mt-3 text-sm ${syncStatus.includes("Error") ? "text-red-600" : "text-green-600"}`}>
            {syncStatus}
          </p>
        )}
      </div>

      {/* Metrics Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-gray-500">Synced Agencies</p>
          <p className="text-2xl font-bold">{metrics.length}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-gray-500">Total Words</p>
          <p className="text-2xl font-bold">{totalWords.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-gray-500">Total Sections</p>
          <p className="text-2xl font-bold">{totalSections.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-gray-500">Avg Sentence Length</p>
          <p className="text-2xl font-bold">{avgSentence}</p>
        </div>
      </div>

      {/* Charts & Table */}
      {metrics.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-8 text-center">
          <p className="text-gray-500 text-lg">
            No data yet. Click &quot;Load Agencies&quot; then select agencies and &quot;Sync Selected&quot;.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <WordCountChart data={metrics} />
            <HistoryChart data={history} />
          </div>
          <MetricsTable data={metrics} onSelect={handleSelectAgency} />
        </div>
      )}
    </div>
  );
}
