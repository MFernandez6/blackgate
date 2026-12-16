import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Liveness only, for BLACKLINE HQ's monitor. Does not touch the database or return any data. */
export async function GET() {
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
