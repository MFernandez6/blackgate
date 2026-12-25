import { prisma } from "@/lib/prisma";

export type SuiteAdjuster = {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
  sessionVersion: number;
  mustChangePassword: boolean;
  mfaEnabledAt: Date | null;
  mfaSecret: string | null;
};

export async function findSuiteAdjuster(email: string): Promise<SuiteAdjuster | null> {
  const rows = await prisma.$queryRaw<SuiteAdjuster[]>`
    select id, email, name, CAST(role AS text) as role, "isActive",
           "sessionVersion", "mustChangePassword", "mfaEnabledAt", "mfaSecret"
    from public."Adjuster"
    where lower(email) = ${email.toLowerCase()}
    limit 1
  `;
  const row = rows[0];
  if (!row) return null;
  return { ...row, sessionVersion: Number(row.sessionVersion) };
}
