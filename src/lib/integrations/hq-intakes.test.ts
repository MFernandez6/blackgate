import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { GET as list } from "@/app/api/hq/intakes/route";
import { GET as detail } from "@/app/api/hq/intakes/[id]/route";

const globalPrisma = globalThis as { prisma?: unknown };
const originalPrisma = globalPrisma.prisma;
const originalSecret = process.env.HQ_INTEGRATION_TOKEN;
const validAuth = "Bearer gate-test-secret";
const eligible = {
  firstName: "Ada",
  lastName: "Example",
  email: "ada@example.com",
  preferredContactMethod: "EMAIL",
  disclosureAccepted: true,
};

function request(authorization?: string) {
  return new Request("http://localhost/api/hq/intakes", {
    headers: authorization ? { authorization } : {},
  });
}

afterEach(() => {
  globalPrisma.prisma = originalPrisma;
  if (originalSecret === undefined) delete process.env.HQ_INTEGRATION_TOKEN;
  else process.env.HQ_INTEGRATION_TOKEN = originalSecret;
});

test("missing secret or invalid bearer is rejected before Prisma", async () => {
  let queries = 0;
  globalPrisma.prisma = {
    get intake() {
      queries += 1;
      throw new Error("Unexpected query");
    },
  };
  delete process.env.HQ_INTEGRATION_TOKEN;
  const missingSecret = await list(request(validAuth));
  assert.equal(missingSecret.status, 401);
  assert.equal(missingSecret.headers.get("cache-control"), "no-store");

  process.env.HQ_INTEGRATION_TOKEN = "gate-test-secret";
  for (const header of [undefined, "gate-test-secret", "Bearer other"]) {
    assert.equal((await list(request(header))).status, 401);
    assert.equal((await detail(request(header), { params: { id: "intake-1" } })).status, 401);
  }
  assert.equal(queries, 0);
});

test("lists the submitted queue with a bounded, email-free projection", async () => {
  process.env.HQ_INTEGRATION_TOKEN = "gate-test-secret";
  const submittedAt = new Date("2026-12-01T10:00:00Z");
  globalPrisma.prisma = {
    intake: {
      count: (query: { where: unknown }) => {
        assert.deepEqual(query.where, { status: "SUBMITTED" });
        return 58;
      },
      findMany: (query: { where: unknown; take: number; select: unknown }) => {
        assert.deepEqual(query.where, { status: "SUBMITTED" });
        assert.equal(query.take, 20);
        assert.deepEqual(query.select, {
          id: true, firstName: true, lastName: true, submittedAt: true, email: true,
        });
        return [
          { ...eligible, id: "intake-1", submittedAt },
          { ...eligible, id: "intake-2", submittedAt, preferredContactMethod: "PHONE" },
        ];
      },
    },
  };
  const response = await list(request(validAuth));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    count: 58,
    recent: [
      { id: "intake-1", name: "Ada Example", submittedAt: submittedAt.toISOString(), canDraft: true },
      { id: "intake-2", name: "Ada Example", submittedAt: submittedAt.toISOString(), canDraft: true },
    ],
  });
});

test("only returns recipient fields for an eligible intake and marks them draft-only", async () => {
  process.env.HQ_INTEGRATION_TOKEN = "gate-test-secret";
  let row: typeof eligible | null = eligible;
  globalPrisma.prisma = {
    intake: {
      findUnique: (query: { where: unknown; select: unknown }) => {
        assert.deepEqual(query.where, { id: "intake-1", status: "SUBMITTED" });
        assert.deepEqual(query.select, {
          firstName: true, email: true,
        });
        return row;
      },
    },
  };
  const read = () => detail(request(validAuth), { params: { id: "intake-1" } });
  const response = await read();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-hq-contact-use"), "draft-only");
  assert.deepEqual(await response.json(), { firstName: "Ada", email: "ada@example.com" });

  for (const unavailable of [
    null,
    { ...eligible, email: " " },
    { ...eligible, email: "invalid" },
    { ...eligible, firstName: " " },
  ]) {
    row = unavailable;
    const notFound = await read();
    assert.equal(notFound.status, 404);
    assert.equal(notFound.headers.get("cache-control"), "no-store");
    assert.deepEqual(await notFound.json(), { error: "Not found" });
  }
});
