import { NextResponse } from "next/server";

export const revalidate = 86400;

const API = "https://bdapis.com/api/v1.2";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const division = searchParams.get("division");

  try {
    const endpoint = division
      ? `${API}/division/${encodeURIComponent(division.toLowerCase())}`
      : `${API}/divisions`;
    const response = await fetch(endpoint, {
      next: { revalidate: 86400 },
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return NextResponse.json({ error: "Location data is temporarily unavailable." }, { status: 502 });
    }
    const payload = await response.json();
    if (payload?.status?.code !== 200 || !Array.isArray(payload.data)) {
      return NextResponse.json({ error: "Invalid location data response." }, { status: 502 });
    }
    return NextResponse.json({ data: payload.data });
  } catch {
    return NextResponse.json({ error: "Unable to load Bangladesh locations." }, { status: 502 });
  }
}
