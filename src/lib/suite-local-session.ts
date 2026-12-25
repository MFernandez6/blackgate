import { encode } from "next-auth/jwt";
import { cookies } from "next/headers";
import { resolveStaffForLogin } from "@/lib/directory";
import { findSuiteAdjuster } from "@/lib/suite-adjuster";
import type { SuiteSession } from "@/lib/suite-session";

function secureCookies(): boolean {
  return (
    process.env.NEXTAUTH_URL?.startsWith("https://") === true ||
    process.env.VERCEL === "1"
  );
}

export async function mintLocalSessionFromSuite(suite: SuiteSession): Promise<boolean> {
  const secret = process.env.NEXTAUTH_SECRET?.trim() || process.env.AUTH_SECRET?.trim();
  if (!secret) return false;

  const adjuster = await findSuiteAdjuster(suite.email);
  if (adjuster) {
    if (!adjuster.isActive) return false;
    if (adjuster.sessionVersion !== suite.sessionVersion) return false;
    if (adjuster.mfaEnabledAt && !suite.mfa) return false;
  }

  const staff = await resolveStaffForLogin(suite.email);
  if (!staff) return false;

  const token = await encode({
    secret,
    maxAge: 8 * 60 * 60,
    token: {
      sub: staff.id,
      id: staff.id,
      email: staff.email,
      name: staff.name,
      role: staff.role,
    },
  });

  const secure = secureCookies();
  cookies().set(secure ? "__Secure-next-auth.session-token" : "next-auth.session-token", token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure,
    maxAge: 8 * 60 * 60,
  });
  return true;
}
