const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  esbuild = require("esbuild");
const app = path.resolve(__dirname, "../.."),
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "service-review-api-")),
  dbStub = path.join(tmp, "db.ts"),
  responseStub = path.join(tmp, "response.ts");
fs.writeFileSync(
  dbStub,
  "export async function createServiceClient(){return globalThis.__serviceReviewDB}",
);
fs.writeFileSync(
  responseStub,
  'export const NextResponse={json:(data,options)=>new Response(JSON.stringify(data),{...options,headers:{"content-type":"application/json"}})}',
);
esbuild.buildSync({
  entryPoints: [
    path.join(
      app,
      "angelcare-marketplace/service-commerce-experience/approved-detail/review-server.ts",
    ),
  ],
  outfile: path.join(tmp, "api.cjs"),
  platform: "node",
  format: "cjs",
  bundle: true,
  alias: {
    "@": app,
    "@/lib/supabase/server": dbStub,
    "next/server": responseStub,
  },
  nodePaths: [app + "/node_modules"],
  logLevel: "warning",
});
const { serviceReviews } = require(path.join(tmp, "api.cjs"));
function database({
  kind = "service",
  status = "published",
  metadata = {},
  error = null,
} = {}) {
  const calls = [];
  return {
    calls,
    from: () => {
      const filters = {};
      const q = {
        select: () => q,
        eq: (k, v) => {
          filters[k] = v;
          return q;
        },
        in: (k, v) => {
          filters[k] = v;
          return q;
        },
        maybeSingle: async () => ({
          data:
            status === filters.status && filters.kind.includes(kind)
              ? { id: "canonical-service-id", kind, metadata }
              : null,
          error: null,
        }),
      };
      return q;
    },
    rpc: async (name, payload) => {
      calls.push({ name, payload });
      return {
        error,
        data: name.includes("submit")
          ? { id: "receipt-id", recorded: true }
          : {
              rating: 5,
              count: 2,
              distribution: [2, 0, 0, 0, 0],
              rows: [],
              total: 2,
              page: 1,
              pageSize: 3,
            },
      };
    },
  };
}
const input = {
  name: "Reviewer",
  body: "Real isolated review input from the service form.",
  rating: 4,
  locale: "fr",
  requestKey: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
};
const request = (body, headers = {}) =>
  new Request(
    "https://example.test/api/angelcare-marketplace/public/services/service-slug/reviews",
    {
      method: body ? "POST" : "GET",
      headers: {
        "content-type": "application/json",
        "x-marketplace-visitor": "guest-visitor-12345",
        ...headers,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    },
  );
test("actual service API enforces canonical service targets, origin, input, visitor and service-only RPC routing", async () => {
  try {
    let db = (global.__serviceReviewDB = database({
      metadata: { rating: 4, review_count: 10 },
    }));
    let response = await serviceReviews(request(), "service-slug"),
      payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.data.count, 12);
    assert.equal(payload.data.rating, 50 / 12);
    assert.equal(payload.data.distribution, null);
    assert.equal(db.calls[0].name, "ac_service_reviews_read_r1");
    for (const options of [
      { kind: "product" },
      { kind: "kit" },
      { status: "draft" },
    ]) {
      db = global.__serviceReviewDB = database(options);
      response = await serviceReviews(request(), "service-slug");
      assert.equal(response.status, 404);
      assert.equal(db.calls.length, 0);
    }
    db = global.__serviceReviewDB = database();
    response = await serviceReviews(
      request(input, { origin: "https://other.test" }),
      "service-slug",
    );
    assert.equal(response.status, 403);
    assert.equal(db.calls.length, 0);
    for (const body of [
      { ...input, rating: 6 },
      { ...input, body: "short" },
      { ...input, requestKey: "invalid" },
    ]) {
      response = await serviceReviews(request(body), "service-slug");
      assert.equal(response.status, 400);
    }
    response = await serviceReviews(
      request(input, { "x-marketplace-visitor": "bad" }),
      "service-slug",
    );
    assert.equal(response.status, 400);
    assert.equal(db.calls.length, 0);
    response = await serviceReviews(
      request(
        { ...input, itemId: "attacker-target", rating: 5 },
        { origin: "https://example.test" },
      ),
      "service-slug",
    );
    payload = await response.json();
    assert.equal(response.status, 201);
    assert.equal(payload.data.recorded, true);
    assert.equal(db.calls[0].name, "ac_service_review_submit_r1");
    assert.equal(db.calls[0].payload.p_item, "canonical-service-id");
    assert.equal(db.calls[0].payload.p_rating, 5);
    assert.equal(db.calls[0].payload.p_visitor.length, 64);
    assert.ok(!JSON.stringify(payload).includes("guest-visitor-12345"));
    db = global.__serviceReviewDB = database({
      error: { code: "42883", message: "Missing function" },
    });
    response = await serviceReviews(request(), "service-slug");
    payload = await response.json();
    assert.equal(payload.error.code, "CONFIGURATION_ERROR");
  } finally {
    delete global.__serviceReviewDB;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
