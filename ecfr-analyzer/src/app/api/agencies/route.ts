import { NextResponse } from "next/server";
import { fetchAgencies } from "@/lib/ecfr";

export async function GET() {
  try {
    const agencies = await fetchAgencies();
    return NextResponse.json({ success: true, data: agencies });
  } catch (error) {
    console.error("Failed to fetch agencies:", error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}
