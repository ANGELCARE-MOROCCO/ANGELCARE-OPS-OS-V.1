const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  esbuild = require("esbuild");
const app = path.resolve(__dirname, "../.."),
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "course-review-api-")),
  dbStub = path.join(tmp, "db.ts"),
  responseStub = path.join(tmp, "response.ts");
fs.writeFileSync(
  dbStub,
  "export async function createServiceClient(){return globalThis.__courseReviewDB}",
);
fs.writeFileSync(
  responseStub,
  'export const NextResponse={json:(data,options)=>new Response(JSON.stringify(data),{...options,headers:{"content-type":"application/json"}})}',
);
esbuild.buildSync({
  entryPoints: [
    path.join(
      app,
      "angelcare-marketplace/academy-commerce-experience/approved-detail/review-server.ts",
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
const { courseReviews } = require(path.join(tmp, "api.cjs"));
function database({
  kind = "training",
  status = "published",
  schema = "academy-course",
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
            status === filters.status &&
            filters.kind.includes(kind) &&
            filters.experience_schema_key.includes(schema)
              ? { id: "canonical-course-id", kind, metadata }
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
  body: "Real isolated review input from the course form.",
  rating: 4,
  locale: "fr",
  requestKey: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
};
const request = (body, headers = {}) =>
  new Request(
    "https://example.test/api/angelcare-marketplace/public/courses/course-slug/reviews",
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
test("actual course API enforces course targets, origin, input, visitor and course-only RPC routing", async () => {
  try {
    let db = (global.__courseReviewDB = database({
      metadata: { rating: 4, review_count: 10 },
    }));
    let response = await courseReviews(request(), "course-slug"),
      payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.data.count, 12);
    assert.equal(payload.data.rating, 50 / 12);
    assert.equal(payload.data.distribution, null);
    assert.equal(db.calls[0].name, "ac_course_reviews_read_r1");
    for (const options of [
      { kind: "product" },
      { kind: "kit" },
      { schema: "preschool-admission" },
      { status: "draft" },
    ]) {
      db = global.__courseReviewDB = database(options);
      response = await courseReviews(request(), "course-slug");
      assert.equal(response.status, 404);
      assert.equal(db.calls.length, 0);
    }
    db = global.__courseReviewDB = database();
    response = await courseReviews(
      request(input, { origin: "https://other.test" }),
      "course-slug",
    );
    assert.equal(response.status, 403);
    assert.equal(db.calls.length, 0);
    for (const body of [
      { ...input, rating: 6 },
      { ...input, body: "short" },
      { ...input, requestKey: "invalid" },
    ]) {
      response = await courseReviews(request(body), "course-slug");
      assert.equal(response.status, 400);
    }
    response = await courseReviews(
      request(input, { "x-marketplace-visitor": "bad" }),
      "course-slug",
    );
    assert.equal(response.status, 400);
    assert.equal(db.calls.length, 0);
    response = await courseReviews(
      request(
        { ...input, itemId: "attacker-target", rating: 5 },
        { origin: "https://example.test" },
      ),
      "course-slug",
    );
    payload = await response.json();
    assert.equal(response.status, 201);
    assert.equal(payload.data.recorded, true);
    assert.equal(db.calls[0].name, "ac_course_review_submit_r1");
    assert.equal(db.calls[0].payload.p_item, "canonical-course-id");
    assert.equal(db.calls[0].payload.p_rating, 5);
    assert.equal(db.calls[0].payload.p_visitor.length, 64);
    assert.ok(!JSON.stringify(payload).includes("guest-visitor-12345"));
    db = global.__courseReviewDB = database({
      error: { code: "42883", message: "Missing function" },
    });
    response = await courseReviews(request(), "course-slug");
    payload = await response.json();
    assert.equal(payload.error.code, "CONFIGURATION_ERROR");
  } finally {
    delete global.__courseReviewDB;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
