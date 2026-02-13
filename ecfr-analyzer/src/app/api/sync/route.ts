import { NextRequest } from "next/server";
import { fetchAgencies, fetchTitleXml, parseTitleXml, Agency } from "@/lib/ecfr";
import { calculateMetrics } from "@/lib/metrics";
import { saveSnapshot } from "@/lib/db";

export const maxDuration = 300;

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const selectedSlugs: string[] = body.agencies || [];
  const date: string | undefined = body.date; // Optional: YYYY-MM-DD format

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      function send(data: object) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      }

      try {
        const dateLabel = date || "latest";
        send({ type: "status", message: `Fetching agencies for ${dateLabel}...` });

        const agencies = await fetchAgencies();
        const targetAgencies = selectedSlugs.length > 0
          ? agencies.filter(a => selectedSlugs.includes(a.slug))
          : agencies;

        if (targetAgencies.length === 0) {
          send({ type: "error", message: "No agencies selected" });
          controller.close();
          return;
        }

        send({ type: "status", message: `Processing ${targetAgencies.length} agencies...` });

        // Build map of title-chapter to agencies
        const agencyByTitleChapter = new Map<string, Agency[]>();
        const titlesNeeded = new Set<number>();

        for (const agency of targetAgencies) {
          for (const ref of agency.cfr_references) {
            const key = `${ref.title}-${ref.chapter}`;
            const existing = agencyByTitleChapter.get(key) || [];
            existing.push(agency);
            agencyByTitleChapter.set(key, existing);
            titlesNeeded.add(ref.title);
          }
        }

        const agencyData = new Map<string, { text: string; sections: number; name: string }>();
        const titlesToFetch = Array.from(titlesNeeded).sort((a, b) => a - b);
        const totalTitles = titlesToFetch.length;

        const downloadMsg = date
          ? `Downloading ${totalTitles} CFR titles (as of ${date})...`
          : `Downloading ${totalTitles} CFR titles (latest)...`;
        send({ type: "progress", phase: "download", current: 0, total: totalTitles, message: downloadMsg });

        for (let i = 0; i < titlesToFetch.length; i++) {
          const titleNum = titlesToFetch[i];
          send({
            type: "progress",
            phase: "download",
            current: i + 1,
            total: totalTitles,
            message: `Downloading Title ${titleNum}${date ? ` (${date})` : ""}...`,
            percent: Math.round(((i + 1) / totalTitles) * 100)
          });

          try {
            const xml = await fetchTitleXml(titleNum, date);
            if (!xml) continue;

            const parsed = parseTitleXml(xml);

            for (const [chapter, data] of parsed.chapterMap) {
              const key = `${titleNum}-${chapter}`;
              const matchedAgencies = agencyByTitleChapter.get(key) || [];

              for (const agency of matchedAgencies) {
                const existing = agencyData.get(agency.slug) || { text: "", sections: 0, name: agency.name };
                agencyData.set(agency.slug, {
                  text: existing.text + data.text,
                  sections: existing.sections + data.sections,
                  name: agency.name,
                });
              }
            }

            if (parsed.chapterMap.size === 0 && parsed.textContent) {
              for (const agency of targetAgencies) {
                const hasTitle = agency.cfr_references.some((ref) => ref.title === titleNum);
                if (hasTitle) {
                  const existing = agencyData.get(agency.slug) || { text: "", sections: 0, name: agency.name };
                  agencyData.set(agency.slug, {
                    text: existing.text + parsed.textContent,
                    sections: existing.sections + parsed.sectionCount,
                    name: agency.name,
                  });
                }
              }
            }
          } catch (err) {
            send({ type: "warning", message: `Failed to process Title ${titleNum}: ${err}` });
          }
        }

        // Save metrics
        send({ type: "progress", phase: "saving", current: 0, total: agencyData.size, message: "Calculating metrics..." });

        let savedCount = 0;
        const agencyEntries = Array.from(agencyData.entries());

        for (let i = 0; i < agencyEntries.length; i++) {
          const [slug, data] = agencyEntries[i];
          if (data.text.length > 0) {
            const metrics = calculateMetrics(data.text, data.sections);
            saveSnapshot({
              agency_slug: slug,
              agency_name: data.name,
              word_count: metrics.wordCount,
              section_count: metrics.sectionCount,
              checksum: metrics.checksum,
              avg_sentence_length: metrics.avgSentenceLength,
              words_per_section: metrics.wordsPerSection,
              cfr_date: date || null,
            });
            savedCount++;

            send({
              type: "progress",
              phase: "saving",
              current: i + 1,
              total: agencyEntries.length,
              message: `Saved ${data.name}`,
              percent: Math.round(((i + 1) / agencyEntries.length) * 100)
            });
          }
        }

        send({
          type: "complete",
          message: `Synced ${savedCount} agencies from ${totalTitles} titles`,
          agenciesProcessed: savedCount,
          titlesProcessed: totalTitles
        });

      } catch (error) {
        send({ type: "error", message: String(error) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
