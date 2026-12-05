import { createHash } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/server";
import {
  apiSuccess,
  apiFailure,
  parseJsonObject,
  requestId,
} from "../../server/request";
import { MarketplaceError } from "../../server/errors";
import {
  mergeReviewSummary,
  reviewBaseline,
  reviewInput,
} from "../../product-commerce-experience/approved-detail/review-model";
/** Course-only bridge: canonical published target, course-only RPC, no client-supplied target ID. */
export async function courseReviews(request: Request, slug: string) {
  const rid = requestId(request);
  try {
    const db = await createServiceClient(),
      url = new URL(request.url),
      { data: item, error } = await db
        .from("angelcare_marketplace_catalog_discovery_v")
        .select("id,kind,experience_schema_key,metadata")
        .eq("slug", slug)
        .eq("status", "published")
        .in("kind", ["training", "course", "programme", "cohort", "certification_pathway", "academy_programme", "workshop"])
        .in("experience_schema_key", [
          "academy-course",
          "academy-cohort",
          "certification-pathway",
          "parent-workshop",
          "institutional-training",
        ])
        .maybeSingle();
    if (error)
      throw new MarketplaceError("INTERNAL_ERROR", "REVIEW_TARGET_READ_FAILED");
    if (!item)
      throw new MarketplaceError("NOT_FOUND", "REVIEW_TARGET_NOT_FOUND");
    if (request.method === "POST") {
      const origin = request.headers.get("origin");
      const host = (
        request.headers.get("x-forwarded-host") ||
        request.headers.get("host") ||
        url.host
      )
        .split(",")[0]
        .trim();
      if (origin && new URL(origin).host !== host)
        throw new MarketplaceError("FORBIDDEN", "REVIEW_ORIGIN_MISMATCH");
      let input;
      try {
        input = reviewInput(await parseJsonObject(request));
      } catch {
        throw new MarketplaceError("VALIDATION_ERROR", "INVALID_REVIEW");
      }
      const visitor = request.headers.get("x-marketplace-visitor") || "";
      if (!/^[A-Za-z0-9._:-]{8,160}$/.test(visitor))
        throw new MarketplaceError(
          "VALIDATION_ERROR",
          "INVALID_REVIEW_VISITOR",
        );
      const hash = createHash("sha256")
        .update("course-review-r1:" + visitor)
        .digest("hex");
      const result = await db.rpc("ac_course_review_submit_r1", {
        p_item: item.id,
        p_request: input.requestKey,
        p_visitor: hash,
        p_name: input.name,
        p_rating: input.rating,
        p_body: input.body,
        p_locale: input.locale,
      });
      if (result.error)
        throw new MarketplaceError(
          result.error.message?.includes("REVIEW_RATE_LIMIT")
            ? "RATE_LIMITED"
            : result.error.code === "42883"
              ? "CONFIGURATION_ERROR"
              : "INTERNAL_ERROR",
          "REVIEW_SUBMISSION_UNAVAILABLE",
        );
      return apiSuccess(result.data, { requestId: rid, status: 201 });
    }
    const page = Math.min(
        10000,
        Math.max(1, Number(url.searchParams.get("page")) || 1),
      ),
      sort = ["newest", "highest", "lowest"].includes(
        url.searchParams.get("sort") || "",
      )
        ? url.searchParams.get("sort")!
        : "newest",
      star = Math.min(
        5,
        Math.max(0, Number(url.searchParams.get("star")) || 0),
      );
    const result = await db.rpc("ac_course_reviews_read_r1", {
      p_item: item.id,
      p_page: Math.floor(page),
      p_sort: sort,
      p_star: Math.floor(star),
    });
    if (result.error)
      throw new MarketplaceError(
        result.error.code === "42883"
          ? "CONFIGURATION_ERROR"
          : "INTERNAL_ERROR",
        "REVIEWS_UNAVAILABLE",
      );
    const data = result.data as {
      rating: number | null;
      count: number;
      distribution: number[];
      rows: unknown[];
      total: number;
      page: number;
      pageSize: number;
    };
    return apiSuccess(
      { ...data, ...mergeReviewSummary(data, reviewBaseline(item.metadata)) },
      { requestId: rid },
    );
  } catch (error) {
    return apiFailure(error, rid);
  }
}
