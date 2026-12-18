import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// setup.ts mocks these for route tests; here we test the real REST client
vi.unmock("@/lib/gcp/app");
vi.unmock("@/lib/gcp/firestore");

import { Firestore, FieldValue, Timestamp } from "@/lib/gcp/firestore";
import type { App, Credential } from "@/lib/gcp/app";

const ROOT = "projects/demo/databases/(default)/documents";

function makeDb() {
  const credential = {
    serviceAccount: { projectId: "demo", clientEmail: "x@demo", privateKey: "k" },
    getAccessToken: async () => "test-token",
  } as unknown as Credential;
  const app: App = { name: "[DEFAULT]", options: { credential } };
  return new Firestore(app);
}

type Call = { url: string; method: string; body: Record<string, unknown> | undefined; auth: string | null };
let calls: Call[];
let responses: Array<{ status?: number; body: unknown }>;

beforeEach(() => {
  calls = [];
  responses = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      calls.push({
        url,
        method: init.method ?? "GET",
        body: typeof init.body === "string" ? JSON.parse(init.body) : undefined,
        auth: new Headers(init.headers).get("authorization"),
      });
      const next = responses.shift() ?? { body: { commitTime: "2026-01-01T00:00:00Z", writeResults: [{}] } };
      return new Response(JSON.stringify(next.body), { status: next.status ?? 200 });
    })
  );
});

afterEach(() => vi.unstubAllGlobals());

describe("REST Firestore client", () => {
  it("reads a document and decodes every value type", async () => {
    responses.push({
      body: {
        name: `${ROOT}/users/u1`,
        fields: {
          name: { stringValue: "Ann" },
          scans: { integerValue: "42" },
          ratio: { doubleValue: 0.5 },
          ok: { booleanValue: true },
          none: { nullValue: null },
          tags: { arrayValue: { values: [{ stringValue: "a" }] } },
          empty: { arrayValue: {} },
          prefs: { mapValue: { fields: { dark: { booleanValue: false } } } },
          at: { timestampValue: "2026-03-04T05:06:07.123456Z" },
        },
      },
    });
    const snap = await makeDb().collection("users").doc("u1").get();
    expect(calls[0].url).toBe(`https://firestore.googleapis.com/v1/${ROOT}/users/u1`);
    expect(calls[0].auth).toBe("Bearer test-token");
    expect(snap.exists).toBe(true);
    expect(snap.id).toBe("u1");
    const data = snap.data()!;
    expect(data).toMatchObject({
      name: "Ann", scans: 42, ratio: 0.5, ok: true, none: null, tags: ["a"], empty: [], prefs: { dark: false },
    });
    expect(data.at).toBeInstanceOf(Timestamp);
    expect(data.at.nanoseconds).toBe(123456000);
    expect(data.at.toDate().toISOString()).toBe("2026-03-04T05:06:07.123Z");
  });

  it("returns a missing snapshot on 404", async () => {
    responses.push({ status: 404, body: { error: { code: 404, status: "NOT_FOUND", message: "nope" } } });
    const snap = await makeDb().doc("users/missing").get();
    expect(snap.exists).toBe(false);
    expect(snap.data()).toBeUndefined();
  });

  it("set() without merge replaces the document", async () => {
    await makeDb().doc("users/u1").set({ a: 1, b: { c: "x" } });
    const write = (calls[0].body!.writes as Record<string, unknown>[])[0];
    expect(calls[0].url).toBe(`https://firestore.googleapis.com/v1/${ROOT}:commit`);
    expect(write).toEqual({
      update: {
        name: `${ROOT}/users/u1`,
        fields: { a: { integerValue: "1" }, b: { mapValue: { fields: { c: { stringValue: "x" } } } } },
      },
    });
  });

  it("set(..., {merge}) masks leaf paths and turns FieldValue into transforms", async () => {
    await makeDb()
      .doc("scanCounts/all")
      .set({ "cw-04": FieldValue.increment(1), meta: { by: "me" } }, { merge: true });
    const write = (calls[0].body!.writes as Record<string, unknown>[])[0];
    expect(write.updateMask).toEqual({ fieldPaths: ["meta.by"] });
    expect(write.updateTransforms).toEqual([{ fieldPath: "`cw-04`", increment: { integerValue: "1" } }]);
    expect((write.update as { fields: unknown }).fields).toEqual({
      meta: { mapValue: { fields: { by: { stringValue: "me" } } } },
    });
  });

  it("update() uses dotted paths, requires the doc to exist, and supports arrayUnion", async () => {
    await makeDb()
      .doc("photos/p1")
      .update({ "stats.views": 3, reportedBy: FieldValue.arrayUnion("u9"), old: FieldValue.delete() });
    const write = (calls[0].body!.writes as Record<string, unknown>[])[0];
    expect(write.currentDocument).toEqual({ exists: true });
    expect(write.updateMask).toEqual({ fieldPaths: ["stats.views", "old"] });
    expect(write.updateTransforms).toEqual([
      { fieldPath: "reportedBy", appendMissingElements: { values: [{ stringValue: "u9" }] } },
    ]);
    expect((write.update as { fields: unknown }).fields).toEqual({
      stats: { mapValue: { fields: { views: { integerValue: "3" } } } },
    });
  });

  it("create() maps ALREADY_EXISTS to error code 6 like firebase-admin", async () => {
    responses.push({ status: 409, body: { error: { code: 409, status: "ALREADY_EXISTS", message: "exists" } } });
    await expect(makeDb().doc("launchList/abc").create({ email: "x" })).rejects.toMatchObject({ code: 6 });
    const write = (calls[0].body!.writes as Record<string, unknown>[])[0];
    expect(write.currentDocument).toEqual({ exists: false });
  });

  it("add() creates a doc with a 20-char auto ID", async () => {
    const ref = await makeDb().collection("journalEntries").add({ text: "hi" });
    expect(ref.id).toMatch(/^[A-Za-z0-9]{20}$/);
    expect(ref.path).toBe(`journalEntries/${ref.id}`);
  });

  it("builds structured queries with AND filters, ordering, limit and select", async () => {
    responses.push({
      body: [
        { document: { name: `${ROOT}/journalEntries/j1`, fields: { userId: { stringValue: "u1" } } }, readTime: "2026-01-01T00:00:00Z" },
        { readTime: "2026-01-01T00:00:00Z" },
      ],
    });
    const snap = await makeDb()
      .collection("journalEntries")
      .where("userId", "==", "u1")
      .where("tags", "array-contains", "walk")
      .orderBy("timestamp", "desc")
      .limit(5)
      .select("userId")
      .get();
    expect(calls[0].url).toBe(`https://firestore.googleapis.com/v1/${ROOT}:runQuery`);
    expect(calls[0].body).toEqual({
      structuredQuery: {
        from: [{ collectionId: "journalEntries" }],
        where: {
          compositeFilter: {
            op: "AND",
            filters: [
              { fieldFilter: { field: { fieldPath: "userId" }, op: "EQUAL", value: { stringValue: "u1" } } },
              { fieldFilter: { field: { fieldPath: "tags" }, op: "ARRAY_CONTAINS", value: { stringValue: "walk" } } },
            ],
          },
        },
        orderBy: [{ field: { fieldPath: "timestamp" }, direction: "DESCENDING" }],
        limit: 5,
        select: { fields: [{ fieldPath: "userId" }] },
      },
    });
    expect(snap.size).toBe(1);
    expect(snap.empty).toBe(false);
    expect(snap.docs[0].id).toBe("j1");
    expect(snap.docs[0].ref.path).toBe("journalEntries/j1");
  });

  it("queries a subcollection under its parent document", async () => {
    responses.push({ body: [{ readTime: "2026-01-01T00:00:00Z" }] });
    const snap = await makeDb().collection("users").doc("u1").collection("scans").get();
    expect(calls[0].url).toBe(`https://firestore.googleapis.com/v1/${ROOT}/users/u1:runQuery`);
    expect(snap.empty).toBe(true);
  });

  it("getAll() returns snapshots in request order", async () => {
    responses.push({
      body: [
        { missing: `${ROOT}/gameConfig/badges`, readTime: "2026-01-01T00:00:00Z" },
        { found: { name: `${ROOT}/gameConfig/xp`, fields: { level: { integerValue: "2" } } }, readTime: "2026-01-01T00:00:00Z" },
      ],
    });
    const db = makeDb();
    const col = db.collection("gameConfig");
    const [badges, xp] = await db.getAll(col.doc("badges"), col.doc("xp"));
    expect(badges.exists).toBe(false);
    expect(xp.data()).toEqual({ level: 2 });
  });

  it("commits a batch of deletes in one request", async () => {
    const db = makeDb();
    const batch = db.batch();
    batch.delete(db.doc("communityPhotos/a"));
    batch.delete(db.doc("communityPhotos/b"));
    await batch.commit();
    expect(calls).toHaveLength(1);
    expect(calls[0].body!.writes).toEqual([
      { delete: `${ROOT}/communityPhotos/a` },
      { delete: `${ROOT}/communityPhotos/b` },
    ]);
  });
});
