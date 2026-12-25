import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { findSuiteAdjuster } from "@/lib/suite-adjuster";
import { suiteSessionConfigured, writeSuiteSession } from "@/lib/suite-session";

export const dynamic = "force-dynamic";

export async function POST() {
  if (!suiteSessionConfigured()) return NextResponse.json({ ok: false, configured: false });
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const adjuster = await findSuiteAdjuster(session.user.email);
  if (adjuster && !adjuster.isActive) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const now = Date.now();
  writeSuiteSession({
    email: session.user.email.toLowerCase(),
    sessionVersion: adjuster?.sessionVersion ?? 0,
    mfa: true,
    issuedAt: now,
    lastActivity: now,
  });
  return NextResponse.json({ ok: true });
}
