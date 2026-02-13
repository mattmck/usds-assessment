import { NextRequest, NextResponse } from "next/server";
import { getLatestMetrics, getHistoricalMetrics } from "@/lib/db";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const type = searchParams.get("type") || "latest";
  const agency = searchParams.get("agency");

  try {
    if (type === "history" && agency) {
      const history = getHistoricalMetrics(agency);
      return NextResponse.json({ success: true, data: history });
    }

    const metrics = getLatestMetrics();
    return NextResponse.json({ success: true, data: metrics });
  } catch (error) {
    console.error("Metrics error:", error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}
