import { hqDraftFields, hqDraftRecipient, hqIntakeQueue } from "@/lib/integrations/hq-intakes";
import { hqJson, hqRead } from "@/lib/integrations/hq-read";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request, { params }: { params: { id: string } }) {
  return hqRead(request, async () => {
    const intake = await prisma.intake.findUnique({
      where: { id: params.id, ...hqIntakeQueue },
      select: hqDraftFields,
    });
    const recipient = intake && hqDraftRecipient(intake);
    if (!recipient) return hqJson({ error: "Not found" }, 404);

    return hqJson(recipient, 200, { "X-HQ-Contact-Use": "draft-only" });
  });
}
