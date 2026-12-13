import { revalidateTag } from "next/cache";
import { CACHE_TAG } from "./policy";
/** After confirmed publication. Direct SQL writes reconcile automatically on cache expiry. */
export function invalidatePublicIndexing() {
  try {
    revalidateTag(CACHE_TAG, { expire: 0 });
  } catch (e) {
    console.warn(
      "[public-indexing] refresh deferred to automatic reconciliation",
      e instanceof Error ? e.message : "unknown",
    );
  }
}
