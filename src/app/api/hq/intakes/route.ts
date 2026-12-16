import { hqDraftFields, hqDraftRecipient, hqIntakeQueue } from "@/lib/integrations/hq-intakes";
import { hqJson, hqRead } from "@/lib/integrations/hq-read";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  return hqRead(request, async () => {
    const [count, intakes] = await Promise.all([
      prisma.intake.count({ where: hqIntakeQueue }),
      prisma.intake.findMany({
        where: hqIntakeQueue,
        orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
        take: 20,
        select: { id: true, lastName: true, submittedAt: true, ...hqDraftFields },
      }),
    ]);

    return hqJson({
      count,
      recent: intakes.map((intake) => ({
        id: intake.id,
        name: `${intake.firstName} ${intake.lastName}`.trim().slice(0, 250) || "Unnamed intake",
        submittedAt: intake.submittedAt.toISOString(),
        canDraft: hqDraftRecipient(intake) !== null,
      })),
    });
  });
}
